'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const { MovieNight } = require('./lib/movienight');
const { listAddresses, currentWifiName, wifiQRText, Tunnel } = require('./lib/network');
const { browse } = require('./lib/library');
const { playFile, findVLC } = require('./lib/player');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');

const night = new MovieNight({
  moviesFile: process.env.MOVIES_FILE || path.join(ROOT, 'movies.txt'),
  cacheFile: process.env.CACHE_FILE || path.join(DATA, 'cache.json'),
  settingsFile: path.join(DATA, 'settings.json'),
}).load();

const tunnel = new Tunnel({ port: PORT, binDir: path.join(DATA, 'bin') });
tunnel.on('status', (s) => {
  if (s.state === 'ready') console.log(`  🌍 Internet link ready: ${s.url}/vote  (room code ${roomCode()})`);
  if (s.state === 'error') console.log(`  ⚠ Internet link: ${s.error}`);
  night.emit();
});

// ------------------------------------------------------------------ connection

function roomCode() {
  if (!night.settings.roomCode) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O, easy to read off a projector
    night.settings.roomCode = Array.from(crypto.randomBytes(4), (b) => letters[b % letters.length]).join('');
    night.saveSettings();
  }
  return night.settings.roomCode;
}

let wifiCache = { at: 0, name: null };
function wifiName() {
  if (Date.now() - wifiCache.at > 30000) wifiCache = { at: Date.now(), name: currentWifiName() };
  return wifiCache.name;
}

/** The address phones should use in LAN / hotspot mode. */
function chosenAddress(addresses, conn) {
  if (conn.address && addresses.some((a) => a.address === conn.address)) return conn.address;
  const pool = conn.mode === 'hotspot' ? addresses.filter((a) => a.kind === 'hotspot') : addresses.filter((a) => a.kind !== 'hotspot');
  return (pool[0] || addresses[0] || { address: 'localhost' }).address;
}

function voteUrl() {
  if (process.env.PUBLIC_URL) return `${process.env.PUBLIC_URL.replace(/\/+$/, '')}/vote`;
  const conn = night.settings.connection;
  if (conn.mode === 'internet') return tunnel.status.url ? `${tunnel.status.url}/vote?k=${roomCode()}` : null;
  return `http://${chosenAddress(listAddresses(), conn)}:${PORT}/vote`;
}

function connectionInfo() {
  const conn = night.settings.connection;
  const addresses = listAddresses();
  return {
    ...conn,
    addresses,
    address: chosenAddress(addresses, conn),
    hotspotFound: addresses.some((a) => a.kind === 'hotspot'),
    currentWifi: wifiName(),
    voteUrl: voteUrl(),
    tunnel: tunnel.status,
    roomCode: conn.mode === 'internet' ? roomCode() : null,
    showWifiQR: conn.mode !== 'internet' && Boolean(conn.wifiName),
  };
}

// ------------------------------------------------------------------ request helpers

/** Requests through the internet tunnel arrive from localhost too, so look for the proxy headers. */
function viaTunnel(req) {
  return Boolean(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']);
}

function isLocal(req) {
  if (process.env.ALLOW_REMOTE_HOST === '1') return true;
  const ip = req.socket.remoteAddress || '';
  return (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') && !viaTunnel(req);
}

function hostOnly(req, res, next) {
  if (isLocal(req)) return next();
  res.status(403).json({ error: 'Host controls only work on the PC running Movie Night.' });
}

function cookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${name}=([\\w-]{1,64})`));
  return m ? m[1] : null;
}

function voterId(req, res) {
  const existing = cookie(req, 'mn_voter');
  if (existing && existing.length >= 8) return existing;
  const id = crypto.randomUUID();
  res.cookie('mn_voter', id, { maxAge: 1000 * 60 * 60 * 24 * 30, httpOnly: true, sameSite: 'lax' });
  return id;
}

/** Over the internet, phones need the room code (it's built into the QR code). */
function roomOk(req) {
  if (!viaTunnel(req)) return true;
  return cookie(req, 'mn_room') === roomCode();
}

function needRoom(req, res, next) {
  if (roomOk(req)) return next();
  res.status(401).json({ error: 'Enter the room code shown on the big screen.', needCode: true });
}

// ------------------------------------------------------------------ app

const app = express();
app.set('trust proxy', false);
app.use(express.json());
app.disable('x-powered-by');

app.get('/', (req, res) => res.redirect(isLocal(req) ? '/host' : '/vote'));
app.get('/host', (req, res) => {
  if (!isLocal(req)) return res.redirect('/vote');
  res.sendFile(path.join(ROOT, 'public', 'host.html'));
});
app.get('/vote', (req, res) => {
  voterId(req, res);
  if (req.query.k) {
    if (String(req.query.k).toUpperCase() === roomCode()) {
      res.cookie('mn_room', roomCode(), { maxAge: 1000 * 60 * 60 * 12, httpOnly: true, sameSite: 'lax' });
    }
    return res.redirect('/vote'); // keep the code out of the address bar
  }
  res.sendFile(path.join(ROOT, 'public', 'vote.html'));
});
app.use('/static', express.static(path.join(ROOT, 'public'), { maxAge: 0 }));

app.post('/api/join', (req, res) => {
  if (String(req.body.code || '').trim().toUpperCase() !== roomCode()) return res.status(400).json({ error: "That code isn't right." });
  res.cookie('mn_room', roomCode(), { maxAge: 1000 * 60 * 60 * 12, httpOnly: true, sameSite: 'lax' });
  res.json({ ok: true });
});

// ---- QR codes
async function qrSvg(text) {
  return QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b0b10', light: '#ffffff' } });
}
app.get('/api/qr.svg', async (req, res) => {
  const url = voteUrl();
  if (!url) return res.status(404).end();
  res.set('Cache-Control', 'no-store').type('image/svg+xml').send(await qrSvg(url));
});
app.get('/api/wifi-qr.svg', hostOnly, async (req, res) => {
  const c = night.settings.connection;
  if (!c.wifiName) return res.status(404).end();
  res.set('Cache-Control', 'no-store').type('image/svg+xml').send(await qrSvg(wifiQRText(c.wifiName, c.wifiPassword)));
});

// ---- live state
function hostState() {
  return { ...night.hostState(), connection: connectionInfo(), vlcFound: Boolean(findVLC(night.settings.vlcPath)) };
}

app.get('/api/state', (req, res) => {
  if (isLocal(req) && req.query.role === 'host') return res.json(hostState());
  if (!roomOk(req)) return res.status(401).json({ needCode: true });
  res.json(night.voterState(voterId(req, res)));
});

// Server-Sent Events: pushes fresh state to every screen and phone whenever anything changes.
app.get('/api/events', needRoom, (req, res) => {
  const host = isLocal(req) && req.query.role === 'host';
  const id = host ? null : voterId(req, res);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  let pending = false;
  const send = () => {
    if (pending) return; // coalesce bursts of changes into one message
    pending = true;
    setTimeout(() => {
      pending = false;
      res.write(`data: ${JSON.stringify(host ? hostState() : night.voterState(id))}\n\n`);
    }, 50);
  };
  send();
  const off = night.onChange(send);
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => {
    off();
    clearInterval(ping);
  });
});

app.post('/api/vote', needRoom, (req, res) => {
  try {
    night.vote(voterId(req, res), req.body.picks ?? []);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---- host controls (only from the PC itself)
const ok = (res) => res.json({ ok: true });
const guard = (fn) => async (req, res) => {
  try {
    const out = await fn(req, res);
    if (!res.headersSent) res.json(out === undefined ? { ok: true } : out);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

app.post('/api/voting', hostOnly, (req, res) => (night.setVoting(req.body.open), ok(res)));
app.post('/api/reveal', hostOnly, (req, res) => (night.reveal(), ok(res)));
app.post('/api/reset', hostOnly, (req, res) => (night.resetVotes(), ok(res)));
app.post('/api/vote-mode', hostOnly, guard((req) => night.setVoteMode(req.body.mode)));

app.post('/api/connection', hostOnly, guard((req) => {
  const b = req.body || {};
  const c = night.settings.connection;
  if (b.mode && !['lan', 'hotspot', 'internet'].includes(b.mode)) throw new Error('Unknown connection type.');
  night.settings.connection = {
    ...c,
    mode: b.mode || c.mode,
    address: b.address !== undefined ? b.address || null : c.address,
    wifiName: b.wifiName !== undefined ? String(b.wifiName).slice(0, 64) : c.wifiName,
    wifiPassword: b.wifiPassword !== undefined ? String(b.wifiPassword).slice(0, 64) : c.wifiPassword,
    configured: true,
  };
  night.saveSettings();
  if (night.settings.connection.mode === 'internet') tunnel.start();
  else tunnel.stop();
  night.emit();
}));
app.post('/api/tunnel/restart', hostOnly, guard(() => {
  tunnel.stop();
  tunnel.start();
}));

app.get('/api/fs', hostOnly, guard((req) => browse(String(req.query.path || ''))));
app.post('/api/folder', hostOnly, guard((req) => night.setFolder(String(req.body.folder || '').trim())));
app.post('/api/rescan', hostOnly, guard(() => night.rescan()));

app.post('/api/movies', hostOnly, guard((req) => ({ ok: true, movie: night.addMovie(String(req.body.name || '')) })));
app.delete('/api/movies/:id', hostOnly, guard((req) => ({ ok: night.removeMovie(req.params.id) })));
app.post('/api/movies/:id/include', hostOnly, guard((req) => night.setIncluded(req.params.id, Boolean(req.body.included))));
app.post('/api/movies/:id/rename', hostOnly, guard((req) => ({ ok: night.rename(req.params.id, req.body.name) })));
app.post('/api/movies/:id/refresh', hostOnly, guard((req) => void night.fetchOne(req.params.id, { force: true })));
app.post('/api/movies/:id/trailer', hostOnly, guard((req) => ({ ok: night.setTrailer(req.params.id, String(req.body.trailer || '').trim()) })));
app.post('/api/movies/:id/play', hostOnly, guard(async (req) => {
  const m = night.find(req.params.id);
  if (!m || !m.file) throw new Error('No movie file for this one on this PC.');
  const player = await playFile(m.file, { vlcPath: night.settings.vlcPath });
  console.log(`  ▶ Playing ${m.name} in ${player}`);
  return { ok: true, player };
}));

app.listen(PORT, '0.0.0.0', () => {
  const line = '─'.repeat(62);
  console.log(`\n${line}\n  🎬  Movie Night is running\n${line}`);
  console.log(`  Projector screen (open on this PC):  http://localhost:${PORT}/host`);
  if (!night.settings.connection.configured) console.log('  → Open it to choose how people connect and where your movies are.');
  else if (voteUrl()) console.log(`  Voting page (phones, via QR code):   ${voteUrl()}`);
  console.log(line);
  console.log(`  Movies folder: ${night.settings.folder || '(not set yet — choose it in ⚙ Settings)'}`);
  console.log(`  Movie info:    ${process.env.TMDB_API_KEY ? 'TMDB + YouTube' : 'Wikipedia + YouTube (set TMDB_API_KEY for richer info)'}`);
  console.log(`  Player:        ${findVLC(night.settings.vlcPath) ? 'VLC' : 'default video player (VLC not found)'}`);
  console.log(`${line}\n`);
  if (night.settings.connection.configured && night.settings.connection.mode === 'internet') tunnel.start();
  night.rescan();
  // Pick up movies added to (or removed from) the folder while the app is running.
  setInterval(() => night.settings.folder && night.rescan(), 30000).unref();
});

process.on('SIGINT', () => {
  tunnel.stop();
  process.exit(0);
});
