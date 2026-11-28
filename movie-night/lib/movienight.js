'use strict';
const fs = require('fs');
const path = require('path');
const { lookupMovie } = require('./metadata');
const { scanFolder } = require('./library');

/** "The Dark Knight (2008)" -> "the-dark-knight-2008" */
function slugify(name) {
  return (
    String(name)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'movie'
  );
}

/**
 * Parses movies.txt (movies typed in by hand, without a file). One per line; "#" comments ignored.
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
    '# Extra movies typed in by hand (movies in your movies folder are added automatically).',
    '# One movie per line. Add a year to pick the right one:   Dune (2021)',
    '# Pin a specific trailer if you like:                      Inception | https://youtu.be/YoHD9XEInc0',
    '',
  ];
  return header.concat(movies.map((m) => (m.trailer ? `${m.name} | ${m.trailer}` : m.name))).join('\n') + '\n';
}

const DEFAULT_SETTINGS = {
  folder: null, // movies folder on this PC
  names: {}, // id -> corrected search name
  trailers: {}, // id -> pinned YouTube trailer (folder movies)
  excluded: [], // ids left out of tonight's vote
  voteMode: 'ranked', // 'ranked' (top 3) | 'simple' (one pick)
  connection: { configured: false, mode: 'lan', address: null, wifiName: '', wifiPassword: '' },
  vlcPath: null,
};

/**
 * Holds the lineup, cached movie info, settings and the ballots. Emits 'change' after every mutation.
 */
class MovieNight {
  constructor({ moviesFile, cacheFile, settingsFile, lookup = lookupMovie }) {
    this.moviesFile = moviesFile;
    this.cacheFile = cacheFile;
    this.settingsFile = settingsFile || path.join(path.dirname(cacheFile), 'settings.json');
    this.lookup = lookup;
    this.manual = []; // [{ id, name, trailer }] from movies.txt
    this.folderMovies = []; // [{ id, file, rel, title }] from the movies folder
    this.folderStatus = { scanning: false, error: null, scannedAt: null };
    this.info = {}; // id -> metadata
    this.infoKey = {}; // id -> name the info was fetched for (refetch when the name changes)
    this.loading = new Set();
    this.ballots = new Map(); // voterId -> [movieId, ...] in order of preference
    this.votingOpen = false;
    this.revealed = false;
    this.settings = structuredClone(DEFAULT_SETTINGS);
    this.listeners = new Set();
  }

  // ------------------------------------------------------------ persistence

  load() {
    if (!fs.existsSync(this.moviesFile)) fs.writeFileSync(this.moviesFile, serializeMovieList([]));
    this.manual = parseMovieList(fs.readFileSync(this.moviesFile, 'utf8'));
    try {
      const cache = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
      this.info = cache.info || cache; // older cache files were a bare id -> info map
      this.infoKey = cache.keys || {};
    } catch {
      this.info = {};
    }
    try {
      const saved = JSON.parse(fs.readFileSync(this.settingsFile, 'utf8'));
      this.settings = { ...structuredClone(DEFAULT_SETTINGS), ...saved, connection: { ...DEFAULT_SETTINGS.connection, ...(saved.connection || {}) } };
    } catch {}
    return this;
  }

  saveMovies() {
    fs.writeFileSync(this.moviesFile, serializeMovieList(this.manual));
  }

  saveCache() {
    fs.mkdirSync(path.dirname(this.cacheFile), { recursive: true });
    fs.writeFileSync(this.cacheFile, JSON.stringify({ info: this.info, keys: this.infoKey }, null, 2));
  }

  saveSettings() {
    fs.mkdirSync(path.dirname(this.settingsFile), { recursive: true });
    fs.writeFileSync(this.settingsFile, JSON.stringify(this.settings, null, 2));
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

  /** Every known movie (folder + typed), with the name we search for and whether it's in tonight's vote. */
  allMovies() {
    const excluded = new Set(this.settings.excluded);
    const fromFolder = this.folderMovies.map((f) => ({
      id: f.id,
      name: this.settings.names[f.id] || f.title,
      trailer: this.settings.trailers[f.id] || null,
      file: f.file,
      rel: f.rel,
      origin: 'folder',
      included: !excluded.has(f.id),
    }));
    const typed = this.manual.map((m) => ({
      ...m,
      name: this.settings.names[m.id] || m.name,
      file: null,
      origin: 'manual',
      included: !excluded.has(m.id),
    }));
    return [...fromFolder, ...typed];
  }

  /** The movies people vote on tonight. */
  lineup() {
    return this.allMovies().filter((m) => m.included);
  }

  find(id) {
    return this.allMovies().find((m) => m.id === id) || null;
  }

  async setFolder(folder) {
    if (folder) {
      const stat = await fs.promises.stat(folder).catch(() => null);
      if (!stat || !stat.isDirectory()) throw new Error("That folder doesn't exist.");
    }
    this.settings.folder = folder || null;
    this.saveSettings();
    await this.rescan();
  }

  /** Re-reads the movies folder. New files get looked up; removed files disappear from the lineup. */
  async rescan() {
    const folder = this.settings.folder;
    if (!folder) {
      this.folderMovies = [];
      this.folderStatus = { scanning: false, error: null, scannedAt: null };
      this.cleanBallots();
      this.emit();
      this.fetchAll(); // typed-in movies still need their info
      return;
    }
    if (this.folderStatus.scanning) return;
    this.folderStatus = { ...this.folderStatus, scanning: true, error: null };
    this.emit();
    try {
      const files = await scanFolder(folder);
      const before = this.folderMovies.map((f) => f.id).join('|');
      this.folderMovies = files.map((f) => ({ ...f, id: `f-${slugify(f.rel)}` }));
      this.folderStatus = { scanning: false, error: null, scannedAt: new Date().toISOString() };
      if (before !== this.folderMovies.map((f) => f.id).join('|')) {
        console.log(`  📁 ${this.folderMovies.length} movie file(s) in ${folder}`);
      }
      this.cleanBallots();
    } catch (e) {
      this.folderStatus = { scanning: false, error: e.message, scannedAt: null };
    }
    this.emit();
    this.fetchAll();
  }

  /** Fetches info for every movie missing from the cache, or whose search name changed. */
  async fetchAll({ force = false, concurrency = 3 } = {}) {
    const queue = this.allMovies().filter((m) => force || !this.info[m.id] || this.infoKey[m.id] !== m.name);
    const worker = async () => {
      while (queue.length) await this.fetchOne(queue.shift().id, { force: true });
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, worker));
  }

  async fetchOne(id, { force = false } = {}) {
    const movie = this.find(id);
    if (!movie || this.loading.has(id) || (!force && this.info[id])) return;
    this.loading.add(id);
    this.emit();
    try {
      const info = await this.lookup(movie.name, movie.trailer);
      if (this.find(id)) {
        this.info[id] = info;
        this.infoKey[id] = movie.name;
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

  /** Adds a movie by name only (no file on this PC). */
  addMovie(rawLine) {
    const [parsed] = parseMovieList(rawLine);
    if (!parsed) throw new Error('Type a movie name.');
    if (this.allMovies().some((m) => m.id === parsed.id || m.name.toLowerCase() === parsed.name.toLowerCase())) {
      throw new Error(`"${parsed.name}" is already in the lineup.`);
    }
    this.manual.push(parsed);
    this.saveMovies();
    this.emit();
    this.fetchOne(parsed.id);
    return parsed;
  }

  /** Typed movies are deleted; folder movies are just left out of the vote (the file is never touched). */
  removeMovie(id) {
    const m = this.find(id);
    if (!m) return false;
    if (m.origin === 'manual') {
      this.manual = this.manual.filter((x) => x.id !== id);
      delete this.info[id];
      this.saveMovies();
      this.saveCache();
    } else {
      this.setIncluded(id, false);
    }
    this.cleanBallots();
    this.emit();
    return true;
  }

  setIncluded(id, included) {
    const set = new Set(this.settings.excluded);
    if (included) set.delete(id);
    else set.add(id);
    this.settings.excluded = [...set];
    this.saveSettings();
    this.cleanBallots();
    this.emit();
  }

  /** Fix a wrong match: search for a different name, e.g. "Dune (1984)". */
  rename(id, name) {
    const m = this.find(id);
    if (!m) return false;
    name = String(name || '').trim();
    if (name) this.settings.names[id] = name;
    else delete this.settings.names[id];
    this.saveSettings();
    this.fetchOne(id, { force: true });
    return true;
  }

  setTrailer(id, trailer) {
    const m = this.find(id);
    if (!m) return false;
    if (m.origin === 'manual') {
      this.manual.find((x) => x.id === id).trailer = trailer || null;
      this.saveMovies();
    } else if (trailer) {
      this.settings.trailers[id] = trailer;
      this.saveSettings();
    } else {
      delete this.settings.trailers[id];
      this.saveSettings();
    }
    this.fetchOne(id, { force: true });
    return true;
  }

  // ------------------------------------------------------------ voting

  /** How many movies each person ranks: 3 in ranked mode (fewer if the lineup is tiny), 1 in simple mode. */
  maxPicks() {
    return this.settings.voteMode === 'simple' ? 1 : Math.min(3, this.lineup().length);
  }

  setVoteMode(mode) {
    if (mode !== 'ranked' && mode !== 'simple') throw new Error('Unknown voting mode.');
    if (mode === this.settings.voteMode) return;
    this.settings.voteMode = mode;
    this.saveSettings();
    this.ballots.clear(); // ballots from the other mode don't make sense any more
    this.revealed = false;
    this.emit();
  }

  /** @param {string[]} picks movie ids, best first. An empty list withdraws the vote. */
  vote(voterId, picks) {
    if (!this.votingOpen) throw new Error('Voting is closed.');
    if (!Array.isArray(picks)) picks = [picks];
    picks = picks.map(String);
    const valid = new Set(this.lineup().map((m) => m.id));
    if (picks.some((id) => !valid.has(id))) throw new Error('Unknown movie.');
    if (new Set(picks).size !== picks.length) throw new Error('Each movie can only be picked once.');
    if (picks.length > this.maxPicks()) throw new Error(`Pick at most ${this.maxPicks()}.`);
    if (picks.length) this.ballots.set(voterId, picks);
    else this.ballots.delete(voterId);
    this.emit();
  }

  /** Drops movies that are no longer in the lineup from everyone's ballot. */
  cleanBallots() {
    const valid = new Set(this.lineup().map((m) => m.id));
    const max = this.maxPicks();
    for (const [voter, picks] of this.ballots) {
      const kept = picks.filter((id) => valid.has(id)).slice(0, max);
      if (kept.length) this.ballots.set(voter, kept);
      else this.ballots.delete(voter);
    }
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
    this.ballots.clear();
    this.revealed = false;
    this.emit();
  }

  /**
   * Ranked: 1st choice = 3 points, 2nd = 2, 3rd = 1. Simple: 1 point per vote.
   * Order = points, then number of 1st choices, then lineup order. That order is the watch order.
   */
  results() {
    const lineup = this.lineup();
    const max = this.maxPicks();
    const simple = this.settings.voteMode === 'simple';
    const stats = Object.fromEntries(lineup.map((m, i) => [m.id, { id: m.id, points: 0, firsts: 0, picks: 0, order: i }]));
    for (const picks of this.ballots.values()) {
      picks.forEach((id, rank) => {
        const s = stats[id];
        if (!s) return;
        s.points += simple ? 1 : max - rank;
        s.picks += 1;
        if (rank === 0) s.firsts += 1;
      });
    }
    const ranking = Object.values(stats)
      .sort((a, b) => b.points - a.points || b.firsts - a.firsts || a.order - b.order)
      .map(({ id, points, firsts, picks }) => ({ id, points, firsts, picks }));
    const top = ranking[0];
    const winners = top && top.points > 0 ? ranking.filter((r) => r.points === top.points && r.firsts === top.firsts).map((r) => r.id) : [];
    return { mode: this.settings.voteMode, maxPicks: max, ranking, winners, totalVoters: this.ballots.size };
  }

  // ------------------------------------------------------------ views

  movieView(m) {
    return {
      id: m.id,
      name: m.name,
      loading: this.loading.has(m.id),
      info: this.info[m.id] || null,
      hasFile: Boolean(m.file),
    };
  }

  /** Full state for the projector screen. */
  hostState() {
    return {
      movies: this.lineup().map((m) => this.movieView(m)),
      library: this.allMovies().map((m) => ({ ...this.movieView(m), origin: m.origin, included: m.included, rel: m.rel || null })),
      folder: this.settings.folder,
      folderStatus: this.folderStatus,
      voteMode: this.settings.voteMode,
      maxPicks: this.maxPicks(),
      votingOpen: this.votingOpen,
      revealed: this.revealed,
      results: this.results(),
    };
  }

  /** State for a phone. Scores are hidden until the host reveals results. */
  voterState(voterId) {
    const r = this.results();
    return {
      movies: this.lineup().map((m) => {
        const v = this.movieView(m);
        delete v.hasFile;
        return v;
      }),
      voteMode: this.settings.voteMode,
      maxPicks: this.maxPicks(),
      votingOpen: this.votingOpen,
      revealed: this.revealed,
      myPicks: (voterId && this.ballots.get(voterId)) || [],
      totalVoters: r.totalVoters,
      results: this.revealed ? r : null,
    };
  }
}

module.exports = { MovieNight, parseMovieList, serializeMovieList, slugify };
