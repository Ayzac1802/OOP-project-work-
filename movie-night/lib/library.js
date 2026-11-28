'use strict';
// Finds the movie files in a folder on this PC and turns messy file names into searchable titles.
const fs = require('fs');
const path = require('path');
const os = require('os');

const VIDEO_EXT = new Set(['.mp4', '.mkv', '.avi', '.mov', '.m4v', '.wmv', '.webm', '.mpg', '.mpeg', '.ts', '.m2ts', '.flv', '.vob']);
const SKIP_FILE = /(^|[\s._-])(sample|trailer|teaser|featurette|extras?|bonus|behind[\s._-]the[\s._-]scenes|deleted[\s._-]scenes?)([\s._-]|$)/i;
const SKIP_DIR = /^(\$recycle\.bin|system volume information|extras?|featurettes?|samples?|subs?|subtitles|bonus|behind the scenes|deleted scenes|trailers?|node_modules|\..*)$/i;
const JUNK =
  /\b(2160p|1080p|1080i|720p|576p|480p|4k|uhd|hdr10?\+?|dv|dolby ?vision|imax|bluray|blu-ray|bdrip|brrip|bdremux|remux|webrip|web-?dl|web|hdtv|hdrip|dvdrip|dvdscr|dvd|hdcam|cam|ts|x264|x265|h ?264|h ?265|hevc|avc|10bit|8bit|aac\d?(?: \d\.\d)?|ac3|dts(?:-hd)?|atmos|truehd|ddp?\d?(?: \d\.\d)?|5\.1|7\.1|proper|repack|extended|unrated|directors ?cut|remastered|multi|dual ?audio|subbed|dubbed|yify|yts(?: mx)?|rarbg|eztv|ettv|psa|tigole|qxr)\b/i;

/**
 * "Dune.Part.Two.2024.1080p.WEB-DL.x264-YTS.mkv" -> "Dune Part Two (2024)"
 * "1917 (2019) [1080p].mp4"                       -> "1917 (2019)"
 */
function cleanTitle(fileName) {
  let s = path.basename(String(fileName)).replace(/\.[a-z0-9]{2,4}$/i, '');
  s = s.replace(/[[{(](?!\s*(?:19|20)\d{2}\s*[\])}])[^\]})]*[\])}]/g, ' '); // drop [YTS.MX], (1080p) … but keep (2019)
  s = s.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim();

  // The release year is the last 19xx/20xx that isn't at the very start (so "1917" and "2001 A Space Odyssey" survive).
  let year = null;
  let cut = s.length;
  for (const m of s.matchAll(/\b(19[2-9]\d|20[0-4]\d)\b/g)) {
    if (m.index > 0) {
      year = m[1];
      cut = m.index;
    }
  }
  if (!year) {
    const junk = s.match(JUNK);
    if (junk && junk.index > 0) cut = junk.index;
  }
  let title = s
    .slice(0, cut)
    .replace(/[\s([{\-–—,]+$/, '')
    .replace(/\s+-\s*$/, '')
    .trim();
  title = title.replace(/\s+/g, ' ');
  if (!title) return '';
  return year ? `${title} (${year})` : title;
}

/** Name to search for: from the file, or from its folder if the file name is useless ("movie.mkv", "CD1.avi"). */
function titleFor(file, root) {
  const fromFile = cleanTitle(file);
  const parent = path.dirname(file);
  const fromDir = parent !== root ? cleanTitle(path.basename(parent)) : '';
  const weak = !fromFile || fromFile.length < 2 || /^(movie|film|video|cd\s?\d|disc\s?\d|part\s?\d|vts.*)$/i.test(fromFile);
  if (weak && fromDir) return fromDir;
  // "Dune (2021)/dune.mkv": the folder knows the year, the file doesn't.
  if (fromDir && !/\(\d{4}\)$/.test(fromFile) && /\(\d{4}\)$/.test(fromDir) &&
      fromDir.toLowerCase().startsWith(fromFile.toLowerCase())) return fromDir;
  return fromFile || path.basename(file);
}

/** Recursively lists video files (max depth 4). Returns [{ file, rel, title, size }]. */
async function scanFolder(root, { maxDepth = 4, minSizeMB = 30 } = {}) {
  const out = [];
  async function walk(dir, depth) {
    let entries;
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (depth < maxDepth && !SKIP_DIR.test(e.name)) await walk(full, depth + 1);
      } else if (e.isFile() && VIDEO_EXT.has(path.extname(e.name).toLowerCase()) && !SKIP_FILE.test(e.name)) {
        let size = 0;
        try {
          size = (await fs.promises.stat(full)).size;
        } catch {}
        if (size && size < minSizeMB * 1024 * 1024) continue; // samples, clips
        out.push({ file: full, rel: path.relative(root, full), title: titleFor(full, root), size });
      }
    }
  }
  await walk(root, 0);
  out.sort((a, b) => a.title.localeCompare(b.title));
  return out;
}

/** For the on-screen folder picker: lists sub-folders of `dir` (or drives / home when empty). */
async function browse(dir) {
  if (!dir) {
    if (process.platform === 'win32') {
      const drives = [];
      for (const letter of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
        try {
          await fs.promises.access(`${letter}:\\`);
          drives.push({ name: `${letter}:\\`, path: `${letter}:\\` });
        } catch {}
      }
      const home = os.homedir();
      return { path: '', parent: null, dirs: [{ name: '🏠 Home', path: home }, ...quickDirs(home), ...drives], videos: 0 };
    }
    dir = os.homedir();
  }
  const abs = path.resolve(dir);
  const entries = await fs.promises.readdir(abs, { withFileTypes: true });
  const dirs = entries
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('$'))
    .map((e) => ({ name: e.name, path: path.join(abs, e.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const videos = entries.filter((e) => e.isFile() && VIDEO_EXT.has(path.extname(e.name).toLowerCase())).length;
  const up = path.dirname(abs);
  const parent = up !== abs ? up : process.platform === 'win32' ? '' : null;
  return { path: abs, parent, dirs, videos };
}

/** Shortcuts shown at the top level on Windows. */
function quickDirs(home) {
  const names = ['Videos', 'Movies', 'Downloads', 'Desktop'];
  return names.map((n) => path.join(home, n)).filter((p) => fs.existsSync(p)).map((p) => ({ name: `📁 ${path.basename(p)}`, path: p }));
}

module.exports = { cleanTitle, titleFor, scanFolder, browse, VIDEO_EXT };
