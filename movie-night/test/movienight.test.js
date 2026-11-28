'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { MovieNight, parseMovieList, slugify } = require('../lib/movienight');
const { parseName, youtubeId, trimSentences, fromWikipedia, youtubeSearch } = require('../lib/metadata');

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

test('voting: one vote per voter, changeable, closed rejects, winners & ties', () => {
  const n = tmpNight(['A', 'B', 'C']);
  assert.throws(() => n.vote('v1', 'a'), /closed/);
  n.setVoting(true);
  n.vote('v1', 'a');
  n.vote('v2', 'b');
  n.vote('v1', 'b'); // change of mind
  assert.throws(() => n.vote('v3', 'zzz'), /Unknown/);
  let r = n.results();
  assert.deepStrictEqual(r.winners, ['b']);
  assert.strictEqual(r.totalVotes, 2);
  n.vote('v3', 'c');
  n.vote('v4', 'c');
  r = n.results();
  assert.deepStrictEqual(r.winners, ['b', 'c']); // tie
  // phones can't see counts before reveal
  assert.strictEqual(n.voterState('v1').results, null);
  assert.strictEqual(n.voterState('v1').myVote, 'b');
  n.reveal();
  assert.strictEqual(n.votingOpen, false);
  assert.ok(n.voterState('v1').results);
  n.removeMovie('c');
  assert.deepStrictEqual(n.results().winners, ['b']);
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
    if (u.includes('youtube.com/results')) return { ok: true, text: async () => '..."videoRenderer":{"videoId":"YoHD9XEInc0"..."videoRenderer":{"videoId":"8hP9D6kZseM"...' };
    throw new Error('unexpected ' + u);
  };
  const w = await fromWikipedia('Inception', null);
  assert.strictEqual(w.title, 'Inception');
  assert.strictEqual(w.year, '2010');
  assert.strictEqual(w.poster, 'https://upload.wikimedia.org/poster.jpg');
  assert.match(w.synopsis, /^Dom Cobb is a thief/);
  assert.deepStrictEqual(await youtubeSearch('Inception trailer'), ['YoHD9XEInc0', '8hP9D6kZseM']);
});
