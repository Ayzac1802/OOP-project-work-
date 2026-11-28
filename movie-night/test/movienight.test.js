'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { MovieNight, parseMovieList, slugify } = require('../lib/movienight');
const { parseName, youtubeId, trimSentences, fromWikipedia, youtubeSearch, pickTrailers } = require('../lib/metadata');
const { scanFolder, cleanTitle } = require('../lib/library');
const { wifiQRText } = require('../lib/network');

function tmpNight(lines) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-'));
  fs.writeFileSync(path.join(dir, 'movies.txt'), lines.join('\n'));
  const fakeLookup = async (name) => ({ title: name, year: null, synopsis: 's', trailers: ['abcdefghijk'] });
  return new MovieNight({ moviesFile: path.join(dir, 'movies.txt'), cacheFile: path.join(dir, 'data', 'c.json'), lookup: fakeLookup }).load();
}

test('parses movie list: comments, duplicates, pinned trailers', () => {
  const list = parseMovieList('# hi\n\nInception\ninception\nDune (2021) | https://youtu.be/8g18jFHCLXk\n');
  assert.deepStrictEqual(list, [
    { id: 'inception', name: 'Inception', trailer: null },
    { id: 'dune-2021', name: 'Dune (2021)', trailer: 'https://youtu.be/8g18jFHCLXk' },
  ]);
  assert.strictEqual(slugify('Amélie'), 'amelie');
});

test('name / url helpers', () => {
  assert.deepStrictEqual(parseName('Dune (2021)'), { query: 'Dune', year: '2021' });
  assert.deepStrictEqual(parseName('Alien'), { query: 'Alien', year: null });
  assert.strictEqual(youtubeId('https://www.youtube.com/watch?v=YoHD9XEInc0&t=3'), 'YoHD9XEInc0');
  assert.strictEqual(youtubeId('https://youtu.be/YoHD9XEInc0'), 'YoHD9XEInc0');
  assert.strictEqual(youtubeId('nope'), null);
  assert.strictEqual(trimSentences('One. Two. Three is long.', 12), 'One. Two.');
});

test('ranked voting: 3/2/1 points, tiebreak on 1st choices, watch order', () => {
  const n = tmpNight(['A', 'B', 'C', 'D']);
  assert.strictEqual(n.settings.voteMode, 'ranked');
  assert.strictEqual(n.maxPicks(), 3);
  assert.throws(() => n.vote('v1', ['a']), /closed/);
  n.setVoting(true);
  n.vote('v1', ['a', 'b', 'c']); // a3 b2 c1
  n.vote('v2', ['b', 'a']); //      b3 a2
  n.vote('v3', ['c', 'b', 'a']); // c3 b2 a1
  assert.throws(() => n.vote('v4', ['a', 'a']), /once/);
  assert.throws(() => n.vote('v4', ['a', 'b', 'c', 'd']), /at most 3/);
  assert.throws(() => n.vote('v4', ['zzz']), /Unknown/);
  let r = n.results();
  // a = 3+2+1 = 6, b = 2+3+2 = 7, c = 1+3 = 4, d = 0
  assert.deepStrictEqual(r.ranking.map((x) => [x.id, x.points, x.firsts]), [['b', 7, 1], ['a', 6, 1], ['c', 4, 1], ['d', 0, 0]]);
  assert.deepStrictEqual(r.winners, ['b']);
  assert.strictEqual(r.totalVoters, 3);
  // v1 changes their mind: b first -> b 8, a 5
  n.vote('v1', ['b', 'a', 'c']);
  assert.deepStrictEqual(n.results().ranking.slice(0, 2).map((x) => [x.id, x.points]), [['b', 8], ['a', 5]]);
  // empty ballot withdraws
  n.vote('v1', []);
  assert.strictEqual(n.results().totalVoters, 2);
  // phones can't see scores before reveal
  assert.strictEqual(n.voterState('v2').results, null);
  assert.deepStrictEqual(n.voterState('v2').myPicks, ['b', 'a']);
  n.reveal();
  assert.strictEqual(n.votingOpen, false);
  assert.ok(n.voterState('v2').results);
});

test('ranked tie on points is broken by number of 1st choices', () => {
  const n = tmpNight(['A', 'B', 'C']);
  n.setVoting(true);
  n.vote('v1', ['a', 'c', 'b']); // a3 c2 b1
  n.vote('v2', ['b', 'c', 'a']); // b3 c2 a1
  n.vote('v3', ['c', 'a', 'b']); // c3 a2 b1   -> a6 b5 c7
  n.vote('v4', ['b', 'a', 'c']); // b3 a2 c1   -> a8 b8 c8 ; firsts a1 b2 c1
  const r = n.results();
  assert.deepStrictEqual(r.ranking.map((x) => x.id), ['b', 'a', 'c']);
  assert.deepStrictEqual(r.winners, ['b']);
});

test('simple mode: one pick, most votes first, switching modes clears ballots', () => {
  const n = tmpNight(['A', 'B', 'C']);
  n.setVoting(true);
  n.vote('v1', ['a', 'b']);
  n.setVoteMode('simple');
  assert.strictEqual(n.results().totalVoters, 0);
  assert.strictEqual(n.maxPicks(), 1);
  assert.throws(() => n.vote('v1', ['a', 'b']), /at most 1/);
  n.vote('v1', ['b']);
  n.vote('v2', ['c']);
  n.vote('v3', ['c']);
  const r = n.results();
  assert.deepStrictEqual(r.ranking.map((x) => [x.id, x.points]), [['c', 2], ['b', 1], ['a', 0]]);
  // excluding a movie removes it from ballots
  n.setIncluded('c', false);
  assert.deepStrictEqual(n.results().winners, ['b']);
  assert.strictEqual(n.results().totalVoters, 1);
});

test('movies folder: finds videos, skips samples, cleans names, folder movies are only excluded', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-lib-'));
  fs.mkdirSync(path.join(dir, 'Dune (2021)'));
  fs.writeFileSync(path.join(dir, 'Dune (2021)', 'dune.mkv'), 'x');
  fs.writeFileSync(path.join(dir, 'Inception.2010.1080p.BluRay.x264.mp4'), 'x');
  fs.writeFileSync(path.join(dir, 'Inception.2010.sample.mp4'), 'x');
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'x');
  fs.mkdirSync(path.join(dir, 'Extras'));
  fs.writeFileSync(path.join(dir, 'Extras', 'Making of.mp4'), 'x');
  const files = await scanFolder(dir, { minSizeMB: 0 });
  assert.deepStrictEqual(files.map((f) => f.title), ['Dune (2021)', 'Inception (2010)']);

  const n = tmpNight([]);
  n.folderMovies = files.map((f) => ({ ...f, id: 'f-' + f.rel }));
  assert.strictEqual(n.lineup().length, 2);
  assert.ok(n.lineup().every((m) => m.file));
  n.removeMovie(n.lineup()[0].id); // folder movie: just left out, file untouched
  assert.strictEqual(n.lineup().length, 1);
  assert.strictEqual(n.allMovies().length, 2);
  assert.ok(fs.existsSync(path.join(dir, 'Dune (2021)', 'dune.mkv')));
});

test('file names become movie titles', () => {
  const cases = {
    'Dune.Part.Two.2024.1080p.WEB-DL.x264-YTS.mkv': 'Dune Part Two (2024)',
    '1917 (2019) [1080p].mp4': '1917 (2019)',
    '2001.A.Space.Odyssey.1968.BluRay.mkv': '2001 A Space Odyssey (1968)',
    'Blade Runner 2049 (2017).mkv': 'Blade Runner 2049 (2017)',
    'Spirited_Away_[BDRip_1080p].mkv': 'Spirited Away',
  };
  for (const [file, want] of Object.entries(cases)) assert.strictEqual(cleanTitle(file), want);
});

test('trailers: teasers, reactions and explainers are filtered out', () => {
  const r = (id, t) => `"videoRenderer":{"videoId":"${id}","title":{"runs":[{"text":"${t}"}]}`;
  const html = r('aaaaaaaaaaa', 'Dune - Official Teaser') + r('bbbbbbbbbbb', 'Dune | Official Main Trailer') +
    r('ccccccccccc', 'Dune Trailer Reaction') + r('ddddddddddd', 'Dune Ending Explained') + r('eeeeeeeeeee', 'DUNE Trailer 2');
  assert.deepStrictEqual(pickTrailers(html), ['bbbbbbbbbbb', 'eeeeeeeeeee']);
});

test('Wi-Fi QR text escapes special characters', () => {
  assert.strictEqual(wifiQRText('My;Net', 'p:a"ss'), 'WIFI:T:WPA;S:My\\;Net;P:p\\:a\\"ss;;');
  assert.strictEqual(wifiQRText('Open', ''), 'WIFI:T:nopass;S:Open;;');
});

test('add movie persists to movies.txt and fetches info', async () => {
  const n = tmpNight(['A']);
  n.addMovie('Dune (2021)');
  assert.throws(() => n.addMovie('dune (2021)'), /already/);
  await new Promise((r) => setTimeout(r, 10));
  assert.match(fs.readFileSync(n.moviesFile, 'utf8'), /^Dune \(2021\)$/m);
  assert.strictEqual(n.info['dune-2021'].trailers[0], 'abcdefghijk');
});

test('Wikipedia + YouTube parsing (mocked network)', async (t) => {
  const realFetch = global.fetch;
  t.after(() => (global.fetch = realFetch));
  global.fetch = async (url) => {
    const u = String(url);
    const json = (o) => ({ ok: true, json: async () => o, text: async () => JSON.stringify(o) });
    if (u.includes('list=search')) return json({ query: { search: [{ title: 'Inception (soundtrack)', snippet: 'album' }, { title: 'Inception', snippet: 'a 2010 science fiction action film' }] } });
    if (u.includes('prop=extracts')) return json({ query: { pages: { 1: {
      title: 'Inception', original: { source: 'https://upload.wikimedia.org/poster.jpg' },
      extract: 'Inception is a 2010 science fiction action film written by Christopher Nolan.\n\n== Plot ==\nDom Cobb is a thief. He steals secrets from dreams. Then a big spoiler happens much later in the film that we do not want to show to people at all because it is long.\n\n== Cast ==\nLeo',
    } } } });
    if (u.includes('youtube.com/results')) return { ok: true, text: async () => '"videoRenderer":{"videoId":"YoHD9XEInc0","title":{"runs":[{"text":"Inception Official Trailer"}]}"videoRenderer":{"videoId":"8hP9D6kZseM","title":{"runs":[{"text":"Inception - Trailer 2"}]}' };
    throw new Error('unexpected ' + u);
  };
  const w = await fromWikipedia('Inception', null);
  assert.strictEqual(w.title, 'Inception');
  assert.strictEqual(w.year, '2010');
  assert.strictEqual(w.poster, 'https://upload.wikimedia.org/poster.jpg');
  assert.match(w.synopsis, /^Dom Cobb is a thief/);
  assert.deepStrictEqual(await youtubeSearch('Inception trailer'), ['YoHD9XEInc0', '8hP9D6kZseM']);
});
