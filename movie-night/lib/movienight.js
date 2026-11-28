'use strict';
const fs = require('fs');
const path = require('path');
const { lookupMovie } = require('./metadata');

/** "The Dark Knight (2008)" -> "the-dark-knight-2008" */
function slugify(name) {
  return (
    String(name)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'movie'
  );
}

/**
 * Parses movies.txt. One movie per line; blank lines and "#" comments are ignored.
 * Optionally pin a trailer:  "Inception | https://youtu.be/YoHD9XEInc0"
 */
function parseMovieList(text) {
  const seen = new Set();
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [name, trailer] = trimmed.split('|').map((s) => s.trim());
    if (!name) continue;
    const id = slugify(name);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, name, trailer: trailer || null });
  }
  return out;
}

function serializeMovieList(movies) {
  const header = [
    '# Movie Night lineup — one movie per line.',
    '# Add a year to pick the right one:      Dune (2021)',
    '# Pin a specific trailer if you like:    Inception | https://youtu.be/YoHD9XEInc0',
    '',
  ];
  return header.concat(movies.map((m) => (m.trailer ? `${m.name} | ${m.trailer}` : m.name))).join('\n') + '\n';
}

/**
 * Holds the lineup, cached movie info and the votes. Emits 'change' after every mutation.
 */
class MovieNight {
  constructor({ moviesFile, cacheFile, lookup = lookupMovie }) {
    this.moviesFile = moviesFile;
    this.cacheFile = cacheFile;
    this.lookup = lookup;
    this.movies = []; // [{ id, name, trailer }]
    this.info = {}; // id -> metadata
    this.loading = new Set(); // ids being looked up
    this.votes = new Map(); // voterId -> movieId
    this.votingOpen = false;
    this.revealed = false;
    this.listeners = new Set();
  }

  // ------------------------------------------------------------ persistence

  load() {
    if (!fs.existsSync(this.moviesFile)) fs.writeFileSync(this.moviesFile, serializeMovieList([]));
    this.movies = parseMovieList(fs.readFileSync(this.moviesFile, 'utf8'));
    try {
      this.info = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
    } catch {
      this.info = {};
    }
    return this;
  }

  saveMovies() {
    fs.writeFileSync(this.moviesFile, serializeMovieList(this.movies));
  }

  saveCache() {
    fs.mkdirSync(path.dirname(this.cacheFile), { recursive: true });
    fs.writeFileSync(this.cacheFile, JSON.stringify(this.info, null, 2));
  }

  // ------------------------------------------------------------ events

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    }
  }

  // ------------------------------------------------------------ lineup

  /** Fetches info for every movie missing from the cache (or all, with force). */
  async fetchAll({ force = false, concurrency = 3 } = {}) {
    const todo = this.movies.filter((m) => force || !this.info[m.id]);
    const queue = [...todo];
    const worker = async () => {
      while (queue.length) await this.fetchOne(queue.shift().id, { force });
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  }

  async fetchOne(id, { force = false } = {}) {
    const movie = this.movies.find((m) => m.id === id);
    if (!movie || this.loading.has(id) || (!force && this.info[id])) return;
    this.loading.add(id);
    this.emit();
    try {
      const info = await this.lookup(movie.name, movie.trailer);
      // The movie might have been removed while we were fetching.
      if (this.movies.some((m) => m.id === id)) {
        this.info[id] = info;
        this.saveCache();
        const where = info.source ? `via ${info.source}` : 'no details found';
        console.log(`  ✓ ${movie.name} — ${where}, ${info.trailers.length} trailer(s)`);
        if (info.errors && info.errors.length) console.log(`    (${info.errors.join('; ')})`);
      }
    } catch (e) {
      console.error(`  ✗ ${movie.name}: ${e.message}`);
    } finally {
      this.loading.delete(id);
      this.emit();
    }
  }

  addMovie(rawLine) {
    const [parsed] = parseMovieList(rawLine);
    if (!parsed) throw new Error('Type a movie name.');
    if (this.movies.some((m) => m.id === parsed.id)) throw new Error(`"${parsed.name}" is already in the lineup.`);
    this.movies.push(parsed);
    this.saveMovies();
    this.emit();
    this.fetchOne(parsed.id);
    return parsed;
  }

  removeMovie(id) {
    const before = this.movies.length;
    this.movies = this.movies.filter((m) => m.id !== id);
    if (this.movies.length === before) return false;
    delete this.info[id];
    for (const [voter, movieId] of this.votes) if (movieId === id) this.votes.delete(voter);
    this.saveMovies();
    this.saveCache();
    this.emit();
    return true;
  }

  setTrailer(id, trailer) {
    const movie = this.movies.find((m) => m.id === id);
    if (!movie) return false;
    movie.trailer = trailer || null;
    this.saveMovies();
    this.fetchOne(id, { force: true });
    return true;
  }

  // ------------------------------------------------------------ voting

  vote(voterId, movieId) {
    if (!this.votingOpen) throw new Error('Voting is closed.');
    if (!this.movies.some((m) => m.id === movieId)) throw new Error('Unknown movie.');
    this.votes.set(voterId, movieId);
    this.emit();
  }

  setVoting(open) {
    this.votingOpen = Boolean(open);
    if (this.votingOpen) this.revealed = false;
    this.emit();
  }

  reveal() {
    this.votingOpen = false;
    this.revealed = true;
    this.emit();
  }

  resetVotes() {
    this.votes.clear();
    this.revealed = false;
    this.emit();
  }

  tally() {
    const counts = Object.fromEntries(this.movies.map((m) => [m.id, 0]));
    for (const movieId of this.votes.values()) if (movieId in counts) counts[movieId] += 1;
    return counts;
  }

  /** Movies sorted by votes (desc), ties keep lineup order. Winners = all tied at the top (if > 0 votes). */
  results() {
    const counts = this.tally();
    const ranking = this.movies
      .map((m, i) => ({ id: m.id, votes: counts[m.id], order: i }))
      .sort((a, b) => b.votes - a.votes || a.order - b.order)
      .map(({ id, votes }) => ({ id, votes }));
    const top = ranking.length ? ranking[0].votes : 0;
    const winners = top > 0 ? ranking.filter((r) => r.votes === top).map((r) => r.id) : [];
    return { ranking, winners, totalVotes: this.votes.size };
  }

  // ------------------------------------------------------------ views

  movieView(m) {
    const info = this.info[m.id] || null;
    return { id: m.id, name: m.name, loading: this.loading.has(m.id), info };
  }

  /** Full state for the projector screen. */
  hostState() {
    return {
      movies: this.movies.map((m) => this.movieView(m)),
      votingOpen: this.votingOpen,
      revealed: this.revealed,
      results: this.results(),
    };
  }

  /** State for a phone. Counts are hidden until the host reveals results. */
  voterState(voterId) {
    const r = this.results();
    return {
      movies: this.movies.map((m) => this.movieView(m)),
      votingOpen: this.votingOpen,
      revealed: this.revealed,
      myVote: (voterId && this.votes.get(voterId)) || null,
      totalVotes: r.totalVotes,
      results: this.revealed ? r : null,
    };
  }
}

module.exports = { MovieNight, parseMovieList, serializeMovieList, slugify };
