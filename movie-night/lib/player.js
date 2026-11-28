'use strict';
// Opens a movie file on this PC: in VLC if it's installed, otherwise in the default video player.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function onPath(bin) {
  const exts = process.platform === 'win32' ? ['.exe', ''] : [''];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const ext of exts) {
      const p = path.join(dir, bin + ext);
      if (dir && fs.existsSync(p)) return p;
    }
  }
  return null;
}

/** Path to VLC, or null. `custom` (from settings or VLC_PATH) wins if it exists. */
function findVLC(custom) {
  const candidates = [custom, process.env.VLC_PATH];
  if (process.platform === 'win32') {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], 'C:\\Program Files', 'C:\\Program Files (x86)']) {
      if (base) candidates.push(path.join(base, 'VideoLAN', 'VLC', 'vlc.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/VLC.app/Contents/MacOS/VLC', path.join(process.env.HOME || '', 'Applications/VLC.app/Contents/MacOS/VLC'));
  }
  for (const c of candidates) if (c && fs.existsSync(c)) return c;
  return onPath('vlc');
}

function launch(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: false });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

/** Opens `file` full screen. Resolves to the name of the player used. */
async function playFile(file, { vlcPath } = {}) {
  if (!fs.existsSync(file)) throw new Error('That movie file is gone — was it moved or renamed? Rescan the folder in Settings.');
  const vlc = findVLC(vlcPath);
  if (vlc) {
    await launch(vlc, ['--fullscreen', '--play-and-exit', file]);
    return 'VLC';
  }
  // No VLC: hand the file to the system's default player.
  if (process.platform === 'win32') await launch('explorer.exe', [file]);
  else if (process.platform === 'darwin') await launch('open', [file]);
  else await launch('xdg-open', [file]);
  return 'your default video player';
}

module.exports = { findVLC, playFile };
