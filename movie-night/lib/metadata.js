'use strict';
// Looks up a movie by name and returns { title, year, synopsis, poster, ... , trailers: [youtubeIds] }.
//
// Sources, in order:
//   1. TMDB (best: poster, backdrop, rating, runtime, official trailers) — only if TMDB_API_KEY is set.
//   2. Wikipedia (synopsis + poster) — no key needed.
//   3. YouTube search (trailer video ids) — no key needed.

const UA = 'MovieNight/1.0 (local movie-night voting app)';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const TIMEOUT_MS = 12000;
/** Videos we never want to show as "the trailer". */
const BAD_TRAILER =
  /teaser|reaction|review|explained|breakdown|\bclip\b|scene|fan[- ]?made|concept|honest|recap|featurette|behind the scenes|interview|easter eggs|vs\.?\b|parody|spoof|soundtrack|full movie|ending/i;

async function getJSON(url, headers = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${new URL(url).host}`);
  return res.json();
}

/** "Dune (2021)" -> { query: "Dune", year: "2021" } */
function parseName(raw) {
  const m = String(raw).trim().match(/^(.*?)\s*\((\d{4})\)\s*$/);
  return m ? { query: m[1].trim(), year: m[2] } : { query: String(raw).trim(), year: null };
}

/** Pulls an 11-char YouTube id out of a URL or bare id. */
function youtubeId(value) {
  if (!value) return null;
  const s = String(value).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** Trim text to roughly `max` chars, ending on a sentence boundary where possible. */
function trimSentences(text, max = 520) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return lastStop > max * 0.4 ? cut.slice(0, lastStop + 1) : cut.replace(/\s+\S*$/, '') + '…';
}

// ---------------------------------------------------------------- TMDB

async function fromTMDB(query, year) {
  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) return null;
  // Long keys are v4 "read access tokens" (Bearer); short ones are v3 api_key params.
  const bearer = key.length > 40;
  const headers = bearer ? { Authorization: `Bearer ${key}` } : {};
  const withKey = (url) => (bearer ? url : `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`);

  const params = new URLSearchParams({ query, include_adult: 'false', language: 'en-US' });
  if (year) params.set('year', year);
  const search = await getJSON(withKey(`https://api.themoviedb.org/3/search/movie?${params}`), headers);
  let hit = search.results && search.results[0];
  if (!hit && year) {
    // Year might be off by one (release dates differ by country) — retry without it.
    params.delete('year');
    const retry = await getJSON(withKey(`https://api.themoviedb.org/3/search/movie?${params}`), headers);
    hit = retry.results && retry.results[0];
  }
  if (!hit) return null;

  const d = await getJSON(
    withKey(`https://api.themoviedb.org/3/movie/${hit.id}?append_to_response=videos&language=en-US`),
    headers
  );
  // Full trailers only — no teasers, clips or featurettes. Official ones first, then highest quality.
  const videos = ((d.videos && d.videos.results) || []).filter(
    (v) => v.site === 'YouTube' && v.type === 'Trailer' && !BAD_TRAILER.test(v.name || '')
  );
  videos.sort((a, b) => (b.official ? 1 : 0) - (a.official ? 1 : 0) || (b.size || 0) - (a.size || 0));

  return {
    source: 'TMDB',
    title: d.title,
    year: (d.release_date || '').slice(0, 4) || null,
    synopsis: d.overview || '',
    tagline: d.tagline || '',
    poster: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : null,
    backdrop: d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : null,
    rating: d.vote_average ? Number(d.vote_average).toFixed(1) : null,
    runtime: d.runtime || null,
    genres: (d.genres || []).map((g) => g.name).slice(0, 3),
    trailers: videos.map((v) => v.key).slice(0, 6),
  };
}

// ---------------------------------------------------------------- Wikipedia

async function fromWikipedia(query, year) {
  const api = 'https://en.wikipedia.org/w/api.php';
  const search = await getJSON(
    `${api}?${new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: `${query} ${year || ''} film`.trim(),
      srlimit: '6',
      format: 'json',
    })}`
  );
  const results = (search.query && search.query.search) || [];
  if (!results.length) return null;
  // Prefer an article that is explicitly about a film, e.g. "Inception (film)".
  const q = query.toLowerCase();
  const isFilm = (r) => /film/i.test(r.title) || /\bfilm\b/i.test(r.snippet);
  const best =
    results.find((r) => r.title.toLowerCase().startsWith(q) && isFilm(r)) ||
    results.find(isFilm) ||
    results[0];

  const page = await getJSON(
    `${api}?${new URLSearchParams({
      action: 'query',
      prop: 'extracts|pageimages',
      explaintext: '1',
      piprop: 'original',
      redirects: '1',
      titles: best.title,
      format: 'json',
    })}`
  );
  const p = Object.values((page.query && page.query.pages) || {})[0];
  if (!p || !p.extract) return null;

  const text = p.extract;
  const intro = text.split(/\n\s*==/)[0].trim();
  // The first few sentences of the "Plot" section are the setup (light on spoilers).
  const plotMatch = text.match(/\n==\s*(Plot|Synopsis|Premise|Plot summary)\s*==\s*\n([\s\S]*?)(\n==[^=]|$)/i);
  const plot = plotMatch ? plotMatch[2].replace(/\n===?[^=]+===?\n/g, '\n').trim() : '';
  const firstSentence = intro.split(/(?<=\.)\s/)[0] || '';
  const yearMatch = firstSentence.match(/\b(19\d{2}|20\d{2})\b/);

  return {
    source: 'Wikipedia',
    title: p.title.replace(/\s*\((\d{4} )?(American |British )?film\)$/i, ''),
    year: year || (yearMatch ? yearMatch[1] : null),
    synopsis: trimSentences(plot || intro, 520),
    tagline: plot ? trimSentences(firstSentence, 220) : '',
    poster: (p.original && p.original.source) || null,
    backdrop: null,
    rating: null,
    runtime: null,
    genres: [],
    trailers: [],
    wikiUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
  };
}

// ---------------------------------------------------------------- YouTube

/** Scrapes YouTube's search page for trailer video ids — no API key required. Teasers etc. are filtered out. */
async function youtubeSearch(searchQuery, limit = 5) {
  const url = `https://www.youtube.com/results?${new URLSearchParams({ search_query: searchQuery, sp: 'EgIQAQ==' })}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_UA,
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie: 'CONSENT=YES+1; SOCS=CAI', // skip the EU cookie-consent interstitial
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for youtube.com`);
  return pickTrailers(await res.text(), limit);
}

/** From a YouTube results page, returns ids of videos whose title says "trailer" and isn't a teaser/reaction/etc. */
function pickTrailers(html, limit = 5) {
  const found = [];
  for (const chunk of html.split('"videoRenderer":{').slice(1)) {
    const id = (chunk.match(/^"videoId":"([\w-]{11})"/) || [])[1];
    const raw = (chunk.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/) || [])[1];
    if (!id || raw === undefined) continue;
    let title;
    try {
      title = JSON.parse(`"${raw}"`);
    } catch {
      title = raw;
    }
    if (!/trailer/i.test(title) || BAD_TRAILER.test(title)) continue;
    if (!found.includes(id)) found.push(id);
    if (found.length >= limit) break;
  }
  return found;
}

// ---------------------------------------------------------------- Combined

/**
 * @param {string} name     e.g. "Inception" or "Dune (2021)"
 * @param {string} [pinnedTrailer] optional YouTube URL/id to use as the first trailer
 */
async function lookupMovie(name, pinnedTrailer) {
  const { query, year } = parseName(name);
  const errors = [];
  let info = null;

  try {
    info = await fromTMDB(query, year);
  } catch (e) {
    errors.push(`TMDB: ${e.message}`);
  }
  if (!info) {
    try {
      info = await fromWikipedia(query, year);
    } catch (e) {
      errors.push(`Wikipedia: ${e.message}`);
    }
  }
  if (!info) {
    info = {
      source: null, title: query, year, synopsis: '', tagline: '', poster: null, backdrop: null,
      rating: null, runtime: null, genres: [], trailers: [],
    };
  }

  if (!info.trailers.length) {
    try {
      info.trailers = await youtubeSearch(`${info.title} ${info.year || ''} official trailer`.replace(/\s+/g, ' '));
    } catch (e) {
      errors.push(`YouTube: ${e.message}`);
    }
  }

  const pinned = youtubeId(pinnedTrailer);
  if (pinned) info.trailers = [pinned, ...info.trailers.filter((t) => t !== pinned)];

  info.trailerSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${info.title} ${info.year || ''} trailer`.trim()
  )}`;
  info.errors = errors;
  info.fetchedAt = new Date().toISOString();
  return info;
}

module.exports = { lookupMovie, parseName, youtubeId, trimSentences, fromWikipedia, fromTMDB, youtubeSearch, pickTrailers };
