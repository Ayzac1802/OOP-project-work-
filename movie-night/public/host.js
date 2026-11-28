/* Projector screen: lineup, movie spotlight + trailers, QR voting, results. */
(() => {
  const { esc, title, posterHTML, metaHTML, subscribe, api } = window.MN;
  const $ = (sel) => document.querySelector(sel);

  let state = { movies: [], votingOpen: false, revealed: false, results: { ranking: [], winners: [], totalVotes: 0 } };
  let view = 'lineup';
  let detailId = null;

  // ------------------------------------------------------------ navigation

  function show(next) {
    view = next;
    for (const el of document.querySelectorAll('.view')) el.classList.toggle('hidden', el.id !== `view-${next}`);
    for (const t of document.querySelectorAll('.tab')) {
      t.classList.toggle('active', t.dataset.view === next || (next === 'detail' && t.dataset.view === 'lineup'));
    }
    render();
    window.scrollTo(0, 0);
  }

  function openDetail(id) {
    detailId = id;
    show('detail');
  }

  function step(delta) {
    const ids = state.movies.map((m) => m.id);
    if (!ids.length) return;
    const i = Math.max(0, ids.indexOf(detailId));
    openDetail(ids[(i + delta + ids.length) % ids.length]);
  }

  // ------------------------------------------------------------ rendering

  function render() {
    renderStatus();
    if (view === 'lineup') renderLineup();
    if (view === 'detail') renderDetail();
    if (view === 'vote') renderVote();
    if (view === 'results') renderResults();
    if (!$('#manage').classList.contains('hidden')) renderManage();
  }

  function renderStatus() {
    const chip = $('#voteStatus');
    chip.classList.toggle('live', state.votingOpen);
    chip.classList.toggle('closed', !state.votingOpen);
    chip.querySelector('.label').textContent = state.votingOpen
      ? `Voting open · ${state.results.totalVotes}`
      : state.revealed ? 'Results are in' : 'Voting closed';
  }

  function renderLineup() {
    $('#emptyLineup').classList.toggle('hidden', state.movies.length > 0);
    $('#grid').innerHTML = state.movies
      .map(
        (m) => `<button class="card" data-id="${esc(m.id)}">
          ${posterHTML(m)}
          <h3>${esc(title(m))}</h3>
          <div class="meta">${metaHTML(m)}</div>
        </button>`
      )
      .join('');
  }

  function renderDetail() {
    const idx = state.movies.findIndex((m) => m.id === detailId);
    if (idx < 0) return show('lineup');
    const m = state.movies[idx];
    const i = m.info || {};
    const bg = $('#detailBg');
    const bgImg = i.backdrop || i.poster;
    bg.style.backgroundImage = bgImg ? `url("${bgImg}")` : 'none';
    bg.classList.toggle('sharp', Boolean(i.backdrop));

    const synopsis = m.loading && !i.synopsis
      ? '<span class="muted">Looking up this movie…</span>'
      : esc(i.synopsis || 'No synopsis found. Try adding the year in brackets via ⚙ Manage, e.g. “Dune (2021)”.');
    const hasTrailer = i.trailers && i.trailers.length;

    $('#detail').innerHTML = `
      ${posterHTML(m)}
      <div>
        <div class="counter">Movie ${idx + 1} of ${state.movies.length}</div>
        <h1>${esc(title(m))}</h1>
        <div class="meta">${metaHTML(m)}</div>
        ${i.tagline ? `<p class="tagline">${esc(i.tagline)}</p>` : ''}
        <p class="synopsis">${synopsis}</p>
        <div class="actions">
          ${hasTrailer
            ? `<button class="btn primary" data-trailer="${esc(m.id)}">▶ Play trailer <span class="muted small">(T)</span></button>`
            : i.trailerSearchUrl
              ? `<a class="btn" href="${esc(i.trailerSearchUrl)}" target="_blank" rel="noopener">Find trailer on YouTube ↗</a>`
              : ''}
          <button class="btn" data-goto="lineup">All movies</button>
        </div>
        ${i.source ? `<div class="source">Info from ${esc(i.source)}</div>` : ''}
      </div>`;
  }

  function renderVote() {
    $('#totalVotes').textContent = state.results.totalVotes;
    $('#votesWord').textContent = state.results.totalVotes === 1 ? 'vote' : 'votes';
    const btn = $('#toggleVotingBtn');
    btn.textContent = state.votingOpen ? 'Close voting' : state.results.totalVotes ? 'Reopen voting' : 'Open voting';
    btn.classList.toggle('primary', !state.votingOpen);

    const counts = Object.fromEntries(state.results.ranking.map((r) => [r.id, r.votes]));
    const max = Math.max(1, ...Object.values(counts));
    // Keep lineup order while voting so bars don't jump around.
    $('#bars').innerHTML = state.movies
      .map((m) => {
        const n = counts[m.id] || 0;
        return `<div class="bar">
          <div class="fill" style="width:${(n / max) * 100}%"></div>
          ${posterHTML(m)}
          <div class="name">${esc(title(m))}</div>
          <div class="count">${n}</div>
        </div>`;
      })
      .join('');
  }

  function renderResults() {
    const r = state.results;
    const byId = Object.fromEntries(state.movies.map((m) => [m.id, m]));
    if (!r.totalVotes || !r.winners.length) {
      $('#results').innerHTML = `<div class="center">
        <h1>No votes yet</h1>
        <p class="muted">Open voting and let everyone scan the QR code.</p>
        <button class="btn primary" data-goto="vote">Go to voting</button>
      </div>`;
      return;
    }

    const winners = r.winners.map((id) => byId[id]).filter(Boolean);
    let hero;
    if (winners.length === 1) {
      const m = winners[0];
      const i = m.info || {};
      hero = `<div class="winner">
        ${posterHTML(m)}
        <div>
          <div class="label">🏆 Tonight we're watching</div>
          <h1>${esc(title(m))}</h1>
          <div class="meta">${metaHTML(m)}</div>
          <p class="votes"><b class="rating">${r.ranking[0].votes}</b> of ${r.totalVotes} votes</p>
          ${i.synopsis ? `<p class="synopsis">${esc(i.synopsis)}</p>` : ''}
          <div class="actions" style="display:flex;gap:12px;margin-top:20px">
            ${i.trailers && i.trailers.length ? `<button class="btn primary" data-trailer="${esc(m.id)}">▶ Play trailer</button>` : ''}
          </div>
        </div>
      </div>`;
    } else {
      hero = `<div class="center" style="padding:4vh 0 0">
        <div class="winner" style="display:block">
          <div class="label">🤝 It's a tie — ${r.ranking[0].votes} votes each</div>
          <h1>Time for a tiebreaker</h1>
        </div>
        <div class="tie-row">
          ${winners.map((m) => `<button class="card" data-id="${esc(m.id)}">${posterHTML(m)}<h3>${esc(title(m))}</h3></button>`).join('')}
        </div>
        <button class="btn primary" id="runoffBtn">Re-vote between these</button>
      </div>`;
    }

    const ranking = r.ranking
      .map((row, i) => {
        const m = byId[row.id];
        return m ? `<div class="rank-row"><span class="pos">${i + 1}.</span><span>${esc(title(m))}</span><span class="n">${row.votes}</span></div>` : '';
      })
      .join('');

    $('#results').innerHTML = `${hero}<div class="ranking"><h2>Full results</h2>${ranking}</div>`;
  }

  function renderManage() {
    $('#manageList').innerHTML = state.movies
      .map((m) => {
        const i = m.info;
        const sub = m.loading
          ? 'Looking up…'
          : i
            ? `${i.source ? `Info: ${i.source}` : 'No details found'} · ${i.trailers.length} trailer${i.trailers.length === 1 ? '' : 's'}`
            : 'Waiting…';
        return `<li class="manage-item">
          ${posterHTML(m)}
          <div><div class="name">${esc(title(m))}</div><div class="sub">${esc(m.name)} — ${esc(sub)}</div></div>
          <div class="row-actions">
            <button class="btn" data-set-trailer="${esc(m.id)}" title="Use a specific YouTube trailer">Trailer</button>
            <button class="btn" data-refresh="${esc(m.id)}" title="Look up again">↻</button>
            <button class="btn danger" data-remove="${esc(m.id)}" title="Remove">✕</button>
          </div>
        </li>`;
      })
      .join('') || '<li class="muted">The lineup is empty. Add a movie above.</li>';
  }

  // ------------------------------------------------------------ trailer player (YouTube IFrame API)

  const trailer = { candidates: [], index: 0, player: null, movie: null };
  let ytReady = null;

  function loadYouTubeAPI() {
    if (ytReady) return ytReady;
    ytReady = new Promise((resolve, reject) => {
      if (window.YT && window.YT.Player) return resolve();
      window.onYouTubeIframeAPIReady = resolve;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytReady = null; reject(new Error('Could not reach YouTube. Is this PC online?')); };
      document.head.appendChild(s);
      setTimeout(() => reject(new Error('YouTube took too long to load.')), 10000);
    });
    return ytReady;
  }

  function trailerMessage(html) {
    const el = $('#trailerMsg');
    el.classList.toggle('hidden', !html);
    el.innerHTML = html || '';
  }

  async function playTrailer(movieId) {
    const m = state.movies.find((x) => x.id === movieId);
    if (!m || !m.info || !m.info.trailers.length) return;
    trailer.movie = m;
    trailer.candidates = m.info.trailers.slice();
    trailer.index = 0;
    $('#trailer').classList.remove('hidden');
    $('#trailerTitle').textContent = `${title(m)} — trailer`;
    $('#trailerYT').href = `https://www.youtube.com/watch?v=${trailer.candidates[0]}`;
    trailerMessage('');
    try {
      await loadYouTubeAPI();
      loadCandidate();
    } catch (e) {
      trailerMessage(`${esc(e.message)}<br><a class="btn" href="${esc(m.info.trailerSearchUrl)}" target="_blank" rel="noopener">Search on YouTube ↗</a>`);
    }
  }

  function loadCandidate() {
    const id = trailer.candidates[trailer.index];
    $('#trailerYT').href = `https://www.youtube.com/watch?v=${id}`;
    $('#trailerNext').classList.toggle('hidden', trailer.candidates.length < 2);
    trailerMessage('');
    if (trailer.player && trailer.player.loadVideoById) {
      trailer.player.loadVideoById(id);
      return;
    }
    trailer.player = new YT.Player('player', {
      videoId: id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3 },
      events: {
        onReady: (e) => e.target.playVideo(),
        onError: () => {
          // 101/150/153 = owner blocks embedding; 100 = removed. Try the next candidate.
          if (trailer.index < trailer.candidates.length - 1) {
            trailer.index += 1;
            loadCandidate();
          } else {
            trailerMessage(`This trailer can't be embedded.<br>
              <a class="btn" href="${esc($('#trailerYT').href)}" target="_blank" rel="noopener">Open on YouTube ↗</a>`);
          }
        },
      },
    });
  }

  function nextTrailer() {
    if (trailer.candidates.length < 2) return;
    trailer.index = (trailer.index + 1) % trailer.candidates.length;
    loadCandidate();
  }

  function closeTrailer() {
    if (document.fullscreenElement === $('#trailer')) document.exitFullscreen().catch(() => {});
    if (trailer.player && trailer.player.destroy) trailer.player.destroy();
    trailer.player = null;
    $('.trailer-frame').innerHTML = '<div id="player"></div>';
    $('#trailer').classList.add('hidden');
  }

  const trailerOpen = () => !$('#trailer').classList.contains('hidden');

  function toggleFullscreen(el = document.documentElement) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen().catch(() => {});
  }

  // ------------------------------------------------------------ manage drawer

  function openManage() {
    $('#manage').classList.remove('hidden');
    renderManage();
    $('#addInput').focus();
  }
  const closeManage = () => $('#manage').classList.add('hidden');
  const manageOpen = () => !$('#manage').classList.contains('hidden');

  $('#addForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#addInput');
    const err = $('#addError');
    err.classList.add('hidden');
    // Allow pasting several names at once, comma- or newline-separated.
    const names = input.value.split(/\n|,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
    for (const name of names) {
      try {
        await api('POST', '/api/movies', { name });
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('hidden');
      }
    }
    input.value = '';
    input.focus();
  });

  // ------------------------------------------------------------ events

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    const d = t.dataset;
    if (d.view) show(d.view);
    else if (d.goto) show(d.goto);
    else if (d.trailer) playTrailer(d.trailer);
    else if (t.classList.contains('card') && d.id) openDetail(d.id);
    else if (d.openManage !== undefined) openManage();
    else if (d.refresh) api('POST', `/api/movies/${d.refresh}/refresh`);
    else if (d.remove) {
      const m = state.movies.find((x) => x.id === d.remove);
      if (m && confirm(`Remove “${title(m)}” from the lineup?`)) api('DELETE', `/api/movies/${d.remove}`);
    } else if (d.setTrailer) {
      const url = prompt('Paste a YouTube link for this movie\'s trailer (leave empty to search automatically):', '');
      if (url !== null) api('POST', `/api/movies/${d.setTrailer}/trailer`, { trailer: url });
    }
  });

  $('#prevBtn').onclick = () => step(-1);
  $('#nextBtn').onclick = () => step(1);
  $('#manageBtn').onclick = () => (manageOpen() ? closeManage() : openManage());
  $('#manageClose').onclick = closeManage;
  $('#fullscreenBtn').onclick = () => toggleFullscreen();
  $('#trailerClose').onclick = closeTrailer;
  $('#trailerNext').onclick = nextTrailer;
  $('#trailerFS').onclick = () => toggleFullscreen($('#trailer'));
  $('#toggleVotingBtn').onclick = () => api('POST', '/api/voting', { open: !state.votingOpen });
  $('#revealBtn').onclick = async () => {
    await api('POST', '/api/reveal');
    show('results');
  };
  $('#resetBtn').onclick = () => {
    if (confirm('Clear every vote and start over?')) api('POST', '/api/reset');
  };
  $('#results').addEventListener('click', async (e) => {
    if (e.target.id !== 'runoffBtn') return;
    // Runoff: drop everyone but the tied movies? Keep it simple — reset votes and reopen.
    if (!confirm('Clear the votes and reopen voting? (Remove the other movies in ⚙ Manage first if you want a runoff between just these.)')) return;
    await api('POST', '/api/reset');
    await api('POST', '/api/voting', { open: true });
    show('vote');
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) {
      if (e.key === 'Escape') closeManage();
      return;
    }
    if (trailerOpen()) {
      if (e.key === 'Escape' && !document.fullscreenElement) closeTrailer();
      else if (e.key.toLowerCase() === 'f') toggleFullscreen($('#trailer'));
      else if (e.key.toLowerCase() === 'n') nextTrailer();
      return;
    }
    const k = e.key;
    if (k === 'Escape') {
      if (manageOpen()) closeManage();
      else if (view === 'detail') show('lineup');
    } else if (k === '1') show('lineup');
    else if (k === '2') show('vote');
    else if (k === '3') show('results');
    else if (k.toLowerCase() === 'm') openManage();
    else if (k.toLowerCase() === 'f') toggleFullscreen();
    else if (view === 'detail' && (k === 'ArrowRight' || k === ' ')) { e.preventDefault(); step(1); }
    else if (view === 'detail' && k === 'ArrowLeft') step(-1);
    else if (view === 'detail' && k.toLowerCase() === 't') playTrailer(detailId);
    else if (view === 'lineup' && k === 'Enter' && state.movies.length && !document.activeElement.closest('.card')) openDetail(state.movies[0].id);
  });

  // ------------------------------------------------------------ boot

  api('GET', '/api/config').then((c) => ($('#voteUrl').textContent = c.voteUrl.replace(/^https?:\/\//, '')));
  subscribe('host', (s) => {
    state = s;
    render();
  });
  show('lineup');
})();
