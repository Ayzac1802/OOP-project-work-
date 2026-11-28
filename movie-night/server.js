'use strict';
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const { MovieNight } = require('./lib/movienight');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;

const night = new MovieNight({
  moviesFile: process.env.MOVIES_FILE || path.join(ROOT, 'movies.txt'),
  cacheFile: process.env.CACHE_FILE || path.join(ROOT, 'data', 'cache.json'),
}).load();

// ------------------------------------------------------------------ network helpers

/** Best guess at this PC's address on the Wi-Fi/LAN, so phones can reach it. */
function lanAddress() {
  const candidates = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal) continue;
      // Skip virtual adapters (VirtualBox, WSL, Docker, VPNs) when we can tell.
      const virtual = /vbox|virtual|vmware|wsl|docker|veth|br-|tailscale|zerotier|hyper-v|vethernet/i.test(name);
      const privateNet = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      candidates.push({ address: a.address, score: (privateNet ? 2 : 0) + (virtual ? -3 : 0) + (a.address.startsWith('192.168.') ? 1 : 0) });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.length ? candidates[0].address : 'localhost';
}

const PUBLIC_URL = (process.env.PUBLIC_URL || `http://${lanAddress()}:${PORT}`).replace(/\/+$/, '');
const VOTE_URL = `${PUBLIC_URL}/vote`;

function isLocal(req) {
  if (process.env.ALLOW_REMOTE_HOST === '1') return true;
  const ip = req.socket.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function hostOnly(req, res, next) {
  if (isLocal(req)) return next();
  res.status(403).json({ error: 'Host controls only work on the PC running Movie Night.' });
}

function voterId(req, res) {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)mn_voter=([\w-]{8,64})/);
  if (match) return match[1];
  const id = crypto.randomUUID();
  res.cookie('mn_voter', id, { maxAge: 1000 * 60 * 60 * 24 * 30, httpOnly: true, sameSite: 'lax' });
  return id;
}

// ------------------------------------------------------------------ app

const app = express();
app.use(express.json());
app.disable('x-powered-by');

app.get('/', (req, res) => res.redirect(isLocal(req) ? '/host' : '/vote'));
app.get('/host', (req, res) => {
  if (!isLocal(req)) return res.redirect('/vote');
  res.sendFile(path.join(ROOT, 'public', 'host.html'));
});
app.get('/vote', (req, res) => {
  voterId(req, res);
  res.sendFile(path.join(ROOT, 'public', 'vote.html'));
});
app.use('/static', express.static(path.join(ROOT, 'public'), { maxAge: 0 }));

app.get('/api/config', (req, res) => res.json({ voteUrl: VOTE_URL }));

app.get('/api/qr.svg', async (req, res) => {
  const svg = await QRCode.toString(VOTE_URL, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0b0b10', light: '#ffffff' },
  });
  res.type('image/svg+xml').send(svg);
});

app.get('/api/state', (req, res) => {
  res.json(isLocal(req) && req.query.role === 'host' ? night.hostState() : night.voterState(voterId(req, res)));
});

// Server-Sent Events: pushes fresh state to every screen and phone whenever anything changes.
app.get('/api/events', (req, res) => {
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
    // Coalesce bursts of changes into one message.
    if (pending) return;
    pending = true;
    setImmediate(() => {
      pending = false;
      res.write(`data: ${JSON.stringify(host ? night.hostState() : night.voterState(id))}\n\n`);
    });
  };
  send();
  const off = night.onChange(send);
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => {
    off();
    clearInterval(ping);
  });
});

app.post('/api/vote', (req, res) => {
  try {
    night.vote(voterId(req, res), String(req.body.movieId || ''));
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---- host controls (only from the PC itself)
app.post('/api/voting', hostOnly, (req, res) => {
  night.setVoting(req.body.open);
  res.json({ ok: true });
});
app.post('/api/reveal', hostOnly, (req, res) => {
  night.reveal();
  res.json({ ok: true });
});
app.post('/api/reset', hostOnly, (req, res) => {
  night.resetVotes();
  res.json({ ok: true });
});
app.post('/api/movies', hostOnly, (req, res) => {
  try {
    res.json({ ok: true, movie: night.addMovie(String(req.body.name || '')) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
app.delete('/api/movies/:id', hostOnly, (req, res) => {
  res.json({ ok: night.removeMovie(req.params.id) });
});
app.post('/api/movies/:id/refresh', hostOnly, (req, res) => {
  night.fetchOne(req.params.id, { force: true });
  res.json({ ok: true });
});
app.post('/api/movies/:id/trailer', hostOnly, (req, res) => {
  res.json({ ok: night.setTrailer(req.params.id, String(req.body.trailer || '').trim()) });
});

app.listen(PORT, '0.0.0.0', () => {
  const line = '─'.repeat(58);
  console.log(`\n${line}\n  🎬  Movie Night is running\n${line}`);
  console.log(`  Projector screen (open on this PC):  http://localhost:${PORT}/host`);
  console.log(`  Voting page (phones, via QR code):   ${VOTE_URL}`);
  console.log(`${line}`);
  console.log(`  Lineup file: ${night.moviesFile}  (${night.movies.length} movies)`);
  console.log(`  Movie info:  ${process.env.TMDB_API_KEY ? 'TMDB + YouTube' : 'Wikipedia + YouTube (set TMDB_API_KEY for richer info)'}`);
  console.log(`${line}\n`);
  night.fetchAll();
});
