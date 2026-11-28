'use strict';
// How phones reach this PC: a Wi-Fi/LAN address, the PC's own hotspot, or a public internet link.
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { EventEmitter } = require('events');

const HOTSPOT_RE = /^192\.168\.137\.|^192\.168\.2\.1$|^10\.42\.0\.1$/; // Windows Mobile Hotspot / macOS sharing / Linux NM
const VIRTUAL_RE = /vbox|virtualbox|vmware|wsl|docker|veth|br-|tailscale|zerotier|hyper-v|vethernet|utun|awdl|llw|tun|tap|loopback/i;

/** Every IPv4 address phones might use, best first. */
function listAddresses() {
  const out = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if ((a.family !== 'IPv4' && a.family !== 4) || a.internal || a.address.startsWith('169.254.')) continue;
      const hotspot = HOTSPOT_RE.test(a.address) || /mobile hotspot|local area connection\*|ap0|bridge100/i.test(name);
      const virtual = !hotspot && VIRTUAL_RE.test(name);
      const wifi = /wi-?fi|wlan|wireless|wlp|en0|airport/i.test(name);
      const kind = hotspot ? 'hotspot' : virtual ? 'virtual' : wifi ? 'wifi' : /eth|en\d|ethernet|lan/i.test(name) ? 'ethernet' : 'other';
      const score = { wifi: 4, ethernet: 3, other: 2, hotspot: 1, virtual: -5 }[kind];
      const label = { hotspot: 'PC hotspot', wifi: 'Wi-Fi', ethernet: 'Cable (Ethernet)', virtual: 'Virtual adapter', other: 'Network' }[kind];
      out.push({ name, address: a.address, kind, label: `${label} · ${name}`, score });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/** The Wi-Fi network name this PC is on, if we can find it (best effort). */
function currentWifiName() {
  try {
    if (process.platform === 'win32') {
      const txt = execFileSync('netsh', ['wlan', 'show', 'interfaces'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
      const m = txt.match(/^\s*SSID\s*:\s*(.+)$/m);
      return m ? m[1].trim() : null;
    }
    if (process.platform === 'darwin') {
      const txt = execFileSync('/usr/sbin/networksetup', ['-getairportnetwork', 'en0'], { encoding: 'utf8', timeout: 3000 });
      const m = txt.match(/Network:\s*(.+)$/m);
      return m ? m[1].trim() : null;
    }
    const txt = execFileSync('iwgetid', ['-r'], { encoding: 'utf8', timeout: 3000 });
    return txt.trim() || null;
  } catch {
    return null;
  }
}

/** Text for a "join this Wi-Fi" QR code (understood by iPhone and Android cameras). */
function wifiQRText(ssid, password) {
  const e = (s) => String(s).replace(/([\\;,:"])/g, '\\$1');
  return password ? `WIFI:T:WPA;S:${e(ssid)};P:${e(password)};;` : `WIFI:T:nopass;S:${e(ssid)};;`;
}

// ------------------------------------------------------------------ internet link (Cloudflare quick tunnel)

function cloudflaredAsset() {
  const arch = process.arch;
  if (process.platform === 'win32') return { file: 'cloudflared.exe', url: `cloudflared-windows-${arch === 'ia32' ? '386' : 'amd64'}.exe` };
  if (process.platform === 'darwin') return { file: 'cloudflared', url: `cloudflared-darwin-${arch === 'arm64' ? 'arm64' : 'amd64'}.tgz`, tgz: true };
  const a = { x64: 'amd64', arm64: 'arm64', arm: 'arm', ia32: '386' }[arch] || 'amd64';
  return { file: 'cloudflared', url: `cloudflared-linux-${a}` };
}

/**
 * Runs `cloudflared tunnel --url http://localhost:PORT`, which gives a free https://….trycloudflare.com link
 * that works from any network (mobile data included). No account needed.
 * Emits 'status' with { state: 'idle'|'downloading'|'starting'|'ready'|'error', url?, error? }.
 */
class Tunnel extends EventEmitter {
  constructor({ port, binDir }) {
    super();
    this.port = port;
    this.binDir = binDir;
    this.proc = null;
    this.status = { state: 'idle' };
  }

  set(status) {
    this.status = status;
    this.emit('status', status);
  }

  async binary() {
    const asset = cloudflaredAsset();
    const local = path.join(this.binDir, asset.file);
    if (fs.existsSync(local)) return local;
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
      const p = dir && path.join(dir, asset.file);
      if (p && fs.existsSync(p)) return p;
    }
    // First use: download Cloudflare's official build from GitHub (~30 MB, once).
    this.set({ state: 'downloading' });
    fs.mkdirSync(this.binDir, { recursive: true });
    const res = await fetch(`https://github.com/cloudflare/cloudflared/releases/latest/download/${asset.url}`, {
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) throw new Error(`Couldn't download the tunnel program (HTTP ${res.status}). Is this PC online?`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (asset.tgz) {
      const tgz = path.join(this.binDir, 'cloudflared.tgz');
      fs.writeFileSync(tgz, buf);
      execFileSync('tar', ['-xzf', tgz, '-C', this.binDir]);
      fs.unlinkSync(tgz);
    } else {
      fs.writeFileSync(local, buf);
    }
    fs.chmodSync(local, 0o755);
    return local;
  }

  async start() {
    if (this.proc) return;
    try {
      const bin = await this.binary();
      this.set({ state: 'starting' });
      const proc = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${this.port}`], {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      this.proc = proc;
      const onData = (d) => {
        const m = String(d).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
        if (m && this.status.url !== m[0]) this.set({ state: 'ready', url: m[0] });
      };
      proc.stdout.on('data', onData);
      proc.stderr.on('data', onData);
      proc.on('error', (e) => this.set({ state: 'error', error: e.message }));
      proc.on('exit', (code) => {
        if (this.proc !== proc) return;
        this.proc = null;
        if (this.status.state !== 'idle') this.set({ state: 'error', error: `The internet link stopped (code ${code}). Try again.` });
      });
      setTimeout(() => {
        if (this.proc === proc && this.status.state === 'starting') {
          this.set({ state: 'error', error: 'The internet link took too long to start. Check the PC is online and try again.' });
        }
      }, 45000);
    } catch (e) {
      this.proc = null;
      this.set({ state: 'error', error: e.message });
    }
  }

  stop() {
    const p = this.proc;
    this.proc = null;
    this.set({ state: 'idle' });
    if (p) p.kill();
  }
}

module.exports = { listAddresses, currentWifiName, wifiQRText, Tunnel };
