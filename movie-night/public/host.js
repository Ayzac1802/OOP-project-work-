/* Projector screen: lineup, movie spotlight, trailers on demand, QR voting, watch-order results, settings. */
(() => {
  const { esc, title, posterHTML, metaHTML, subscribe, api } = window.MN;
  const $ = (sel) => document.querySelector(sel);

  let state = null;
  let view = 'lineup';
  let detailId = null;
  let firstState = true;

  // ------------------------------------------------------------ helpers

  function toast(msg, bad = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('bad', bad);
    t.classList.remove('hidden');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.add('hidden'), 3500);
  }

  async function call(method, url, body) {
    try {
      return await api(method, url, body);
    } catch (e) {
      toast(e.message, true);
      throw e;
    }
  }

  async function playMovie(id) {
    const m = state && state.library.find((x) => x.id === id);
    if (!m || !m.hasFile) return;
    toast(`Opening ${title(m)}…`);
    try {
      const r = await call('POST', `/api/movies/${id}/play`);
      toast(`▶ ${title(m)} is opening in ${r.player}`);
    } catch {}
  }

  const isRanked = () => state.voteMode === 'ranked';
  const scoreText = (row) =>
    isRanked() ? `${row.points} pts` : `${row.points} vote${row.points === 1 ? '' : 's'}`;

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
    if (!state) return;
    renderTopbar();
    if (view === 'lineup') renderLineup();
    if (view === 'detail') renderDetail();
    if (view === 'vote') renderVote();
    if (view === 'results') renderResults();
    if (settingsOpen()) renderSettingsLive();
  }

  function renderTopbar() {
    const chip = $('#voteStatus');
    chip.classList.toggle('live', state.votingOpen);
    chip.classList.toggle('closed', !state.votingOpen);
    chip.querySelector('.label').textContent = state.votingOpen
      ? `Voting open · ${state.results.totalVoters}`
      : state.revealed ? 'Results are in' : 'Voting closed';
    const c = state.connection;
    const labels = { lan: '📶 Same Wi-Fi', hotspot: '🔥 PC hotspot', internet: '🌍 Internet' };
    let text = labels[c.mode] || 'Connection';
    if (c.mode === 'internet' && c.tunnel.state !== 'ready') text += c.tunnel.state === 'error' ? ' ⚠' : ' …';
    $('#connChip').textContent = text;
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

  function actionButtons(m, { big = false } = {}) {
    const i = m.info || {};
    const parts = [];
    if (m.hasFile) parts.push(`<button class="btn primary" data-play="${esc(m.id)}">▶ Play movie${big ? ' <span class="small">(P)</span>' : ''}</button>`);
    if (i.trailers && i.trailers.length) {
      parts.push(`<button class="btn ${m.hasFile ? '' : 'primary'}" data-trailer="${esc(m.id)}">🎞 Watch trailer${big ? ' <span class="small muted">(T)</span>' : ''}</button>`);
    } else if (i.trailerSearchUrl) {
      parts.push(`<a class="btn" href="${esc(i.trailerSearchUrl)}" target="_blank" rel="noopener">Find trailer on YouTube ↗</a>`);
    }
    return parts.join('');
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
      : esc(i.synopsis || 'No synopsis found. If this is the wrong movie, fix its name in ⚙ Settings → Lineup, e.g. “Dune (2021)”.');

    $('#detail').innerHTML = `
      ${posterHTML(m)}
      <div>
        <div class="counter">Movie ${idx + 1} of ${state.movies.length}</div>
        <h1>${esc(title(m))}</h1>
        <div class="meta">${metaHTML(m)}</div>
        ${i.tagline ? `<p class="tagline">${esc(i.tagline)}</p>` : ''}
        <p class="synopsis">${synopsis}</p>
        <div class="actions">
          ${actionButtons(m, { big: true })}
          <button class="btn" data-goto="lineup">All movies</button>
        </div>
        ${i.source ? `<div class="source">Info from ${esc(i.source)}</div>` : ''}
      </div>`;
  }

  function renderQRCard() {
    const c = state.connection;
    const key = JSON.stringify([c.voteUrl, c.showWifiQR, c.wifiName, c.wifiPassword, c.mode, c.tunnel.state, c.roomCode]);
    const card = $('#qrCard');
    if (card.dataset.key === key) return; // don't reload the QR images on every vote
    card.dataset.key = key;

    if (!c.voteUrl) {
      card.innerHTML = c.tunnel.state === 'error'
        ? `<div class="qr-wait"><h1>Internet link failed</h1><p class="muted">${esc(c.tunnel.error || '')}</p>
             <div class="row"><button class="btn primary" id="retryTunnel">Try again</button><button class="btn" data-settings="connection">Use Wi-Fi instead</button></div></div>`
        : `<div class="qr-wait"><div class="spinner"></div><h1>Starting the internet link…</h1>
             <p class="muted">${c.tunnel.state === 'downloading' ? 'Downloading the tunnel program (first time only, ~30 MB)…' : 'This takes a few seconds.'}</p></div>`;
      return;
    }
    const bust = encodeURIComponent(c.voteUrl);
    const voteQR = `<img src="/api/qr.svg?u=${bust}" alt="QR code to the voting page">`;
    const shownUrl = c.voteUrl.replace(/^https?:\/\//, '').replace(/\?k=.*$/, '');
    const roomCode = c.roomCode ? `<div class="room-code">Room code <b>${esc(c.roomCode)}</b></div>` : '';

    if (c.showWifiQR) {
      card.innerHTML = `
        <div class="qr-steps">
          <div>
            <div class="step-n">1</div><h3>Join the Wi-Fi</h3>
            <img src="/api/wifi-qr.svg?u=${encodeURIComponent(c.wifiName + c.wifiPassword)}" alt="QR code to join the Wi-Fi">
            <div class="wifi-name">📶 ${esc(c.wifiName)}</div>
          </div>
          <div>
            <div class="step-n">2</div><h3>Scan to vote</h3>
            ${voteQR}
            <div class="vote-url">${esc(shownUrl)}</div>
          </div>
        </div>
        <p class="muted small">One ballot per phone · change it any time until voting closes</p>`;
    } else {
      card.innerHTML = `
        <h1>Scan to vote</h1>
        ${voteQR}
        <div class="vote-url">${esc(shownUrl)}</div>
        ${roomCode}
        <p class="muted small">${c.mode === 'internet' ? 'Works on Wi-Fi or mobile data' : 'Connect to the same Wi-Fi as this PC'} · one ballot per phone · change it any time until voting closes</p>`;
    }
  }

  function renderVote() {
    renderQRCard();
    const r = state.results;
    $('#totalVotes').textContent = r.totalVoters;
    $('#votesWord').textContent = r.totalVoters === 1 ? 'person voted' : 'people voted';
    $('#modeNote').textContent = isRanked()
      ? `Ranked: everyone picks their top ${state.maxPicks} · 1st = ${state.maxPicks} pts${state.maxPicks > 1 ? `, 2nd = ${state.maxPicks - 1}` : ''}${state.maxPicks > 2 ? ', 3rd = 1' : ''}`
      : 'Simple: one vote each';
    const btn = $('#toggleVotingBtn');
    btn.textContent = state.votingOpen ? 'Close voting' : r.totalVoters ? 'Reopen voting' : 'Open voting';
    btn.classList.toggle('primary', !state.votingOpen);

    const byId = Object.fromEntries(r.ranking.map((x) => [x.id, x]));
    const max = Math.max(1, ...r.ranking.map((x) => x.points));
    // Keep lineup order while voting so bars don't jump around.
    $('#bars').innerHTML = state.movies
      .map((m) => {
        const row = byId[m.id] || { points: 0, firsts: 0 };
        return `<div class="bar">
          <div class="fill" style="width:${(row.points / max) * 100}%"></div>
          ${posterHTML(m)}
          <div class="name">${esc(title(m))}</div>
          <div class="count">${row.points}<small>${isRanked() ? `pts · ${row.firsts}× 1st` : row.points === 1 ? 'vote' : 'votes'}</small></div>
        </div>`;
      })
      .join('');
  }

  function renderResults() {
    const r = state.results;
    const byId = Object.fromEntries(state.movies.map((m) => [m.id, m]));
    if (!r.totalVoters || !r.winners.length) {
      $('#results').innerHTML = `<div class="center">
        <h1>No votes yet</h1>
        <p class="muted">Open voting and let everyone scan the QR code.</p>
        <button class="btn primary" data-goto="vote">Go to voting</button>
      </div>`;
      return;
    }

    const winners = r.winners.map((id) => byId[id]).filter(Boolean);
    const top = r.ranking[0];
    let hero;
    if (winners.length === 1) {
      const m = winners[0];
      const i = m.info || {};
      hero = `<div class="winner">
        ${posterHTML(m)}
        <div>
          <div class="label">🏆 First up tonight</div>
          <h1>${esc(title(m))}</h1>
          <div class="meta">${metaHTML(m)}</div>
          <p class="votes"><b class="rating">${scoreText(top)}</b>${isRanked() ? ` · 1st choice for ${top.firsts} of ${r.totalVoters}` : ` of ${r.totalVoters}`}</p>
          ${i.synopsis ? `<p class="synopsis">${esc(i.synopsis)}</p>` : ''}
          <div class="actions" style="display:flex;gap:12px;margin-top:20px;flex-wrap:wrap">${actionButtons(m)}</div>
        </div>
      </div>`;
    } else {
      hero = `<div class="center" style="padding:4vh 0 0">
        <div class="winner" style="display:block">
          <div class="label">🤝 It's a tie — ${scoreText(top)} each</div>
          <h1>Time for a tiebreaker</h1>
        </div>
        <div class="tie-row">
          ${winners.map((m) => `<button class="card" data-id="${esc(m.id)}">${posterHTML(m)}<h3>${esc(title(m))}</h3></button>`).join('')}
        </div>
        <button class="btn primary" id="runoffBtn">Re-vote between these</button>
      </div>`;
    }

    const order = r.ranking
      .map((row, i) => {
        const m = byId[row.id];
        if (!m) return '';
        const detail = isRanked()
          ? `${row.firsts}× 1st · on ${row.picks} ballot${row.picks === 1 ? '' : 's'}`
          : '';
        return `<div class="rank-row">
          <span class="pos">${i + 1}.</span>
          ${posterHTML(m)}
          <div><div class="t">${esc(title(m))}</div>${detail ? `<div class="sub">${detail}</div>` : ''}</div>
          <span class="n">${scoreText(row)}</span>
          ${m.hasFile ? `<button class="btn small" data-play="${esc(m.id)}" title="Play this movie">▶</button>` : ''}
        </div>`;
      })
      .join('');

    $('#results').innerHTML = `${hero}<div class="ranking"><h2>Watch order</h2>${order}</div>`;
  }

  // ------------------------------------------------------------ trailer player (YouTube IFrame API) — only on click

  const trailer = { candidates: [], index: 0, player: null };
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
      setTimeout(() => { ytReady = null; reject(new Error('YouTube took too long to load.')); }, 10000);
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
            trailerMessage(`This trailer can't be played here.<br>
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

  // ------------------------------------------------------------ settings

  let stab = 'connection';
  let draftConn = null; // connection form being edited (not overwritten by live updates)
  let browser = { path: null, data: null, error: null };
  let welcome = false;

  const settingsOpen = () => !$('#settings').classList.contains('hidden');

  function openSettings(tab = stab) {
    $('#settings').classList.remove('hidden');
    switchTab(tab);
  }

  function closeSettings() {
    $('#settings').classList.add('hidden');
    welcome = false;
  }

  function switchTab(tab) {
    stab = tab;
    for (const b of document.querySelectorAll('[data-stab]')) b.classList.toggle('active', b.dataset.stab === tab);
    if (tab === 'connection') draftConn = null;
    if (tab === 'folder' && !browser.data) browseTo(state.folder || '');
    $('#settingsTitle').textContent = welcome ? 'Welcome! Let’s set up movie night' : 'Settings';
    renderSettings();
  }

  /** Full re-render of the current settings tab (on open / tab switch / option click). */
  function renderSettings() {
    const el = $('#stab');
    if (stab === 'connection') el.innerHTML = connectionTab();
    if (stab === 'folder') el.innerHTML = folderTab();
    if (stab === 'voting') el.innerHTML = votingTab();
    if (stab === 'lineup') el.innerHTML = lineupTab();
  }

  /** Light re-render on live updates: never touches fields the user is typing in. */
  function renderSettingsLive() {
    if (stab === 'connection') {
      const live = $('#connLive');
      if (live) live.innerHTML = connectionLive();
    } else if (stab === 'folder') {
      const s = $('#folderStatus');
      if (s) s.innerHTML = folderStatus();
    } else if (stab === 'voting') {
      $('#stab').innerHTML = votingTab();
    } else if (stab === 'lineup') {
      const list = $('#libList');
      if (list) list.innerHTML = lineupItems();
      const c = $('#libCount');
      if (c) c.textContent = lineupCount();
    }
  }

  // ---- connection tab
  function connectionTab() {
    const c = state.connection;
    if (!draftConn) {
      draftConn = {
        mode: c.mode,
        address: c.address,
        wifiName: c.wifiName || '',
        wifiPassword: c.wifiPassword || '',
      };
    }
    const d = draftConn;
    const opt = (mode, icon, name, text) =>
      `<button class="option ${d.mode === mode ? 'active' : ''}" data-conn-mode="${mode}"><span class="big">${icon}</span><b>${name}</b><span>${text}</span></button>`;

    const addrs = c.addresses.filter((a) => (d.mode === 'hotspot' ? a.kind === 'hotspot' : a.kind !== 'hotspot' || c.addresses.length === 1));
    const addrSelect = addrs.length > 1
      ? `<label class="field">Network to use
          <select id="connAddress">${addrs.map((a) => `<option value="${esc(a.address)}" ${a.address === d.address ? 'selected' : ''}>${esc(a.label)} — ${esc(a.address)}</option>`).join('')}</select>
        </label>`
      : '';
    const wifiFields = (label) => `
      <label class="field">${label} name<input type="text" id="wifiName" value="${esc(d.wifiName)}" placeholder="${esc(state.connection.currentWifi ? `e.g. ${state.connection.currentWifi}` : 'e.g. Home-WiFi')}"></label>
      <label class="field">Password<input type="password" id="wifiPassword" value="${esc(d.wifiPassword)}" placeholder="leave empty if it has none"></label>
      <p class="muted small">Optional. If you fill this in, the vote screen shows a second QR code that joins phones to the Wi-Fi without anyone typing the password. Saved only on this PC.</p>`;

    let details = '';
    if (d.mode === 'lan') {
      details = `
        <div class="note">Guests connect to <b>${c.currentWifi ? esc(c.currentWifi) : 'the same Wi-Fi network as this PC'}</b> — any router, any number of people. Their phones can stay on mobile data too; most phones use Wi-Fi when it's available.</div>
        ${addrSelect}
        <h3 style="margin-top:18px">Wi-Fi QR code for guests</h3>
        ${wifiFields('Wi-Fi')}
        <div class="note warn">Some public / guest Wi-Fi blocks phones from reaching other devices. If phones can't open the page, switch to <b>Over the internet</b>.</div>`;
    } else if (d.mode === 'hotspot') {
      details = `
        ${c.hotspotFound
          ? `<div class="note good">✓ Hotspot is on. Phones that join it can vote.</div>${addrSelect}`
          : `<div class="note warn"><b>Turn on your PC's hotspot first:</b>
              <ol><li>Windows: <b>Settings → Network &amp; internet → Mobile hotspot</b> → On. (Mac: System Settings → General → Sharing → Internet Sharing.)</li>
              <li>Copy the network name and password shown there into the boxes below.</li>
              <li>Click <b>Check again</b>.</li></ol>
              <div class="row" style="margin-top:10px"><button class="btn small" id="recheck">Check again</button></div></div>`}
        <h3 style="margin-top:18px">Hotspot details for the QR code</h3>
        ${wifiFields('Hotspot')}
        <p class="muted small">Note: a PC hotspot usually allows about 8 phones. For more people, use Same Wi-Fi or Over the internet.</p>`;
    } else {
      details = `
        <div class="note">You get a secure link (https://…trycloudflare.com) that works from <b>any</b> network — Wi-Fi or mobile data — for as many people as you like. It's free, and the first time it downloads a small program from Cloudflare.</div>
        <div class="note">A 4-letter <b>room code</b> is built into the QR code, so only people in the room can vote. Anyone typing the link by hand needs the code shown on screen.</div>
        <div class="note warn">This PC must be online the whole time voting is open.</div>`;
    }

    return `
      <h3>How will people connect?</h3>
      <p class="lead">Pick how guests' phones reach this PC. You can change this any time.</p>
      <div class="options">
        ${opt('lan', '📶', 'Same Wi-Fi as this PC', 'Everyone joins the Wi-Fi your PC is on. Best at home or a venue.')}
        ${opt('hotspot', '🔥', "This PC's hotspot", 'Your PC makes its own Wi-Fi. Good when there is no other Wi-Fi.')}
        ${opt('internet', '🌍', 'Over the internet', 'A public link. Works on mobile data and any Wi-Fi.')}
      </div>
      ${details}
      <div id="connLive">${connectionLive()}</div>
      <div class="row end">
        <button class="btn primary" id="saveConn">${welcome ? 'Save and continue →' : 'Save'}</button>
      </div>`;
  }

  function connectionLive() {
    const c = state.connection;
    if (!draftConn || draftConn.mode !== c.mode || !c.configured) return '';
    if (c.mode === 'internet') {
      const t = c.tunnel;
      if (t.state === 'ready') return `<div class="note good">✓ Internet link is live: <b>${esc(t.url)}</b> · room code <b>${esc(c.roomCode)}</b></div>`;
      if (t.state === 'error') return `<div class="note warn">⚠ ${esc(t.error)} <button class="btn small" id="retryTunnel">Try again</button></div>`;
      return `<div class="note status-line"><div class="spinner"></div>${t.state === 'downloading' ? 'Downloading the tunnel program (first time only)…' : 'Starting the internet link…'}</div>`;
    }
    return `<div class="note good">✓ Phones will open <b>${esc(c.voteUrl || '')}</b></div>`;
  }

  function readConnForm() {
    if (!draftConn) return;
    const a = $('#connAddress');
    if (a) draftConn.address = a.value;
    const n = $('#wifiName');
    if (n) draftConn.wifiName = n.value;
    const p = $('#wifiPassword');
    if (p) draftConn.wifiPassword = p.value;
  }

  // ---- folder tab
  function folderTab() {
    return `
      <h3>Your movies folder</h3>
      <p class="lead">Point the app at the folder where your movie files are. Every video in it (and its sub-folders) joins the lineup, and <b>▶ Play movie</b> opens the file in ${state.vlcFound ? 'VLC' : 'your video player'}. Files are never moved or changed.</p>
      <div id="folderStatus">${folderStatus()}</div>
      <div class="browser">
        <div class="browser-path">📁 <span id="browserPath">${esc((browser.data && browser.data.path) || 'This PC')}</span></div>
        <div class="browser-list">${browserList()}</div>
        <div class="browser-foot">
          <span class="muted small">${browser.data && browser.data.path ? `${browser.data.videos} video file${browser.data.videos === 1 ? '' : 's'} directly in here` : 'Choose a drive or folder'}</span>
          <button class="btn primary small" id="useFolder" ${browser.data && browser.data.path ? '' : 'disabled'}>Use this folder</button>
        </div>
      </div>
      <label class="field" style="margin-top:16px">…or paste a folder path
        <div class="row"><input type="text" id="folderPath" placeholder="${navigator.platform.startsWith('Win') ? 'D:\\Movies' : '/Users/you/Movies'}" style="flex:1"><button class="btn" id="usePath">Use</button></div>
      </label>
      ${state.vlcFound
        ? '<div class="note good">✓ VLC found — movies open full screen in VLC.</div>'
        : '<div class="note warn">VLC isn\'t installed, so movies open in your default video player. For the best experience install VLC from <b>videolan.org</b>, then restart Movie Night.</div>'}
      ${welcome ? '<div class="row end"><button class="btn" data-stab="voting">Skip for now</button><button class="btn primary" data-stab="voting">Next →</button></div>' : ''}`;
  }

  function folderStatus() {
    const s = state.folderStatus;
    if (!state.folder) return '<div class="note warn">No folder chosen yet.</div>';
    const count = state.library.filter((m) => m.origin === 'folder').length;
    const body = s.scanning
      ? '<div class="spinner"></div> Looking for movies…'
      : s.error
        ? `⚠ ${esc(s.error)}`
        : `✓ ${count} movie${count === 1 ? '' : 's'} found`;
    return `<div class="note ${s.error ? 'warn' : 'good'}"><div class="status-line">${body}</div>
      <div class="row" style="margin-top:8px"><code>${esc(state.folder)}</code>
      <button class="btn small" id="rescan">↻ Rescan</button><button class="btn small danger" id="clearFolder">Stop using</button></div></div>`;
  }

  function browserList() {
    if (browser.error) return `<p class="error" style="padding:10px 14px">${esc(browser.error)}</p>`;
    if (!browser.data) return '<p class="muted" style="padding:10px 14px">Loading…</p>';
    const d = browser.data;
    const up = d.parent !== null ? `<button data-browse="${esc(d.parent)}">⬆ Up</button>` : '';
    const dirs = d.dirs.map((x) => `<button data-browse="${esc(x.path)}">📁 ${esc(x.name.replace(/^📁 /, ''))}</button>`).join('');
    return up + (dirs || '<p class="muted" style="padding:10px 14px">No sub-folders here.</p>');
  }

  async function browseTo(p) {
    try {
      browser = { path: p, data: await api('GET', `/api/fs?path=${encodeURIComponent(p)}`), error: null };
    } catch (e) {
      browser = { ...browser, error: e.message };
    }
    if (settingsOpen() && stab === 'folder') renderSettings();
  }

  async function useFolder(folder) {
    try {
      await call('POST', '/api/folder', { folder });
      toast(folder ? 'Movies folder saved' : 'Stopped using that folder');
      browser = { path: null, data: null, error: null };
      if (folder) await browseTo(folder);
      if (welcome) switchTab('voting');
      else renderSettings();
    } catch {}
  }

  // ---- voting tab
  function votingTab() {
    const opt = (mode, icon, name, text) =>
      `<button class="option ${state.voteMode === mode ? 'active' : ''}" data-vote-mode="${mode}"><span class="big">${icon}</span><b>${name}</b><span>${text}</span></button>`;
    return `
      <h3>How do people vote?</h3>
      <p class="lead">The results become the watch order for the night: first, second, third…</p>
      <div class="options">
        ${opt('ranked', '🥇', 'Ranked — top 3', 'Everyone picks a 1st, 2nd and 3rd choice. 1st = 3 points, 2nd = 2, 3rd = 1. Ties go to the movie with more 1st choices.')}
        ${opt('simple', '☝️', 'Simple — one vote', 'Everyone picks one movie. The order is simply most votes to fewest.')}
      </div>
      <div class="note">Changing the voting type clears any votes already cast.</div>
      ${state.results.totalVoters ? `<div class="row"><button class="btn danger" id="resetVotes">Clear all ${state.results.totalVoters} ballots</button></div>` : ''}
      ${welcome ? '<div class="row end"><button class="btn primary" data-stab="lineup">Next →</button></div>' : ''}`;
  }

  // ---- lineup tab
  function lineupCount() {
    const on = state.library.filter((m) => m.included).length;
    return `${on} of ${state.library.length} in tonight's vote`;
  }

  function lineupTab() {
    return `
      <h3>Tonight's lineup</h3>
      <p class="lead">Untick movies you don't want in tonight's vote. If a movie shows the wrong poster or synopsis, use <b>Fix name</b> (add the year, e.g. “Dune (2021)”).</p>
      <div class="row">
        <span id="libCount" class="muted">${lineupCount()}</span>
        <span style="flex:1"></span>
        <button class="btn small" data-include-all="1">Tick all</button>
        <button class="btn small" data-include-all="0">Untick all</button>
      </div>
      <ul id="libList" class="lib-list">${lineupItems()}</ul>
      <h3 style="margin-top:24px">Add a movie by name</h3>
      <p class="muted small">For movies that aren't in your folder (no ▶ Play button for these). Separate several with commas.</p>
      <form id="addForm" class="row">
        <input type="text" id="addInput" placeholder="e.g. Paddington 2" style="flex:1" autocomplete="off">
        <button class="btn primary">Add</button>
      </form>
      ${welcome ? '<div class="row end"><button class="btn primary" id="finishSetup">Done — let\'s go 🎬</button></div>' : ''}`;
  }

  function lineupItems() {
    if (!state.library.length) return '<li class="muted">No movies yet. Choose your movies folder, or add a movie by name below.</li>';
    return state.library
      .map((m) => {
        const i = m.info;
        const looked = m.loading ? 'looking up…' : i ? (i.source ? `info: ${i.source}` : 'no info found') : 'waiting…';
        const where = m.origin === 'folder' ? `📁 ${m.rel}` : '✍ typed in';
        return `<li class="lib-item ${m.included ? '' : 'off'}">
          <input type="checkbox" data-include="${esc(m.id)}" ${m.included ? 'checked' : ''} title="Include in tonight's vote">
          ${posterHTML(m)}
          <div><div class="name">${esc(title(m))}${i && i.year ? ` <span class="muted">(${esc(i.year)})</span>` : ''}</div>
            <div class="sub">${esc(where)} · ${esc(looked)}</div></div>
          <div class="row-actions">
            <button class="btn" data-rename="${esc(m.id)}" title="Search for a different name">Fix name</button>
            <button class="btn" data-set-trailer="${esc(m.id)}" title="Use a specific YouTube trailer">Trailer</button>
            <button class="btn" data-refresh="${esc(m.id)}" title="Look up again">↻</button>
            ${m.origin === 'manual' ? `<button class="btn danger" data-remove="${esc(m.id)}" title="Remove">✕</button>` : ''}
          </div>
        </li>`;
      })
      .join('');
  }

  // ------------------------------------------------------------ events

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    const d = t.dataset;
    if (d.view) show(d.view);
    else if (d.goto) show(d.goto);
    else if (d.play) playMovie(d.play);
    else if (d.trailer) playTrailer(d.trailer);
    else if (t.classList.contains('card') && d.id) openDetail(d.id);
    else if (d.settings) openSettings(d.settings);
    else if (d.stab) switchTab(d.stab);
    // connection
    else if (d.connMode) {
      readConnForm();
      draftConn.mode = d.connMode;
      draftConn.address = null;
      renderSettings();
    } else if (t.id === 'saveConn') {
      readConnForm();
      await call('POST', '/api/connection', draftConn).catch(() => {});
      toast('Connection saved');
      if (welcome) switchTab('folder');
    } else if (t.id === 'recheck') {
      readConnForm();
      renderSettings();
    } else if (t.id === 'retryTunnel') call('POST', '/api/tunnel/restart').catch(() => {});
    // folder
    else if (d.browse !== undefined) browseTo(d.browse);
    else if (t.id === 'useFolder') useFolder(browser.data.path);
    else if (t.id === 'usePath') {
      const p = $('#folderPath').value.trim();
      if (p) useFolder(p);
    } else if (t.id === 'rescan') call('POST', '/api/rescan').catch(() => {});
    else if (t.id === 'clearFolder') {
      if (confirm('Stop using this folder? Its movies leave the lineup (the files are not touched).')) useFolder('');
    }
    // voting
    else if (d.voteMode) {
      if (d.voteMode === state.voteMode) return;
      if (state.results.totalVoters && !confirm('Changing the voting type clears the votes cast so far. Continue?')) return;
      call('POST', '/api/vote-mode', { mode: d.voteMode }).catch(() => {});
    } else if (t.id === 'resetVotes') {
      if (confirm('Clear every ballot and start over?')) call('POST', '/api/reset').catch(() => {});
    }
    // lineup
    else if (d.includeAll !== undefined) {
      const on = d.includeAll === '1';
      for (const m of state.library) if (m.included !== on) await api('POST', `/api/movies/${m.id}/include`, { included: on }).catch(() => {});
    } else if (d.refresh) call('POST', `/api/movies/${d.refresh}/refresh`).catch(() => {});
    else if (d.remove) {
      const m = state.library.find((x) => x.id === d.remove);
      if (m && confirm(`Remove “${title(m)}”?`)) call('DELETE', `/api/movies/${d.remove}`).catch(() => {});
    } else if (d.rename) {
      const m = state.library.find((x) => x.id === d.rename);
      const name = prompt('Search for this movie as (add the year to be precise, e.g. "Dune (2021)"):', m ? m.name : '');
      if (name !== null) call('POST', `/api/movies/${d.rename}/rename`, { name }).catch(() => {});
    } else if (d.setTrailer) {
      const url = prompt("Paste a YouTube link for this movie's trailer (leave empty to search automatically):", '');
      if (url !== null) call('POST', `/api/movies/${d.setTrailer}/trailer`, { trailer: url }).catch(() => {});
    } else if (t.id === 'finishSetup') {
      closeSettings();
      show('lineup');
    }
  });

  document.addEventListener('change', (e) => {
    const id = e.target.dataset && e.target.dataset.include;
    if (id) call('POST', `/api/movies/${id}/include`, { included: e.target.checked }).catch(() => {});
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'addForm') return;
    e.preventDefault();
    const input = $('#addInput');
    const names = input.value.split(/\n|,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
    for (const name of names) await call('POST', '/api/movies', { name }).catch(() => {});
    input.value = '';
    input.focus();
  });

  $('#prevBtn').onclick = () => step(-1);
  $('#nextBtn').onclick = () => step(1);
  $('#settingsBtn').onclick = () => (settingsOpen() ? closeSettings() : openSettings());
  $('#settingsClose').onclick = closeSettings;
  $('#settings').addEventListener('mousedown', (e) => { if (e.target.id === 'settings') closeSettings(); });
  $('#fullscreenBtn').onclick = () => toggleFullscreen();
  $('#trailerClose').onclick = closeTrailer;
  $('#trailerNext').onclick = nextTrailer;
  $('#trailerFS').onclick = () => toggleFullscreen($('#trailer'));
  $('#toggleVotingBtn').onclick = () => call('POST', '/api/voting', { open: !state.votingOpen }).catch(() => {});
  $('#revealBtn').onclick = async () => {
    await call('POST', '/api/reveal').catch(() => {});
    show('results');
  };
  $('#results').addEventListener('click', async (e) => {
    if (e.target.id !== 'runoffBtn') return;
    const tied = new Set(state.results.winners);
    const others = state.movies.filter((m) => !tied.has(m.id));
    if (!confirm(`Re-vote between just the tied movies? The other ${others.length} will be unticked for now (re-tick them in ⚙ Settings → Lineup).`)) return;
    for (const m of others) await api('POST', `/api/movies/${m.id}/include`, { included: false });
    await api('POST', '/api/reset');
    await api('POST', '/api/voting', { open: true });
    show('vote');
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea, select')) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    if (trailerOpen()) {
      if (e.key === 'Escape' && !document.fullscreenElement) closeTrailer();
      else if (e.key.toLowerCase() === 'f') toggleFullscreen($('#trailer'));
      else if (e.key.toLowerCase() === 'n') nextTrailer();
      return;
    }
    if (settingsOpen()) {
      if (e.key === 'Escape') closeSettings();
      return;
    }
    const k = e.key;
    const lower = k.toLowerCase();
    if (k === 'Escape' && view === 'detail') show('lineup');
    else if (k === '1') show('lineup');
    else if (k === '2') show('vote');
    else if (k === '3') show('results');
    else if (lower === 's') openSettings();
    else if (lower === 'f') toggleFullscreen();
    else if (view === 'detail' && (k === 'ArrowRight' || k === ' ')) { e.preventDefault(); step(1); }
    else if (view === 'detail' && k === 'ArrowLeft') step(-1);
    else if (view === 'detail' && lower === 't') playTrailer(detailId);
    else if (view === 'detail' && lower === 'p') playMovie(detailId);
    else if (view === 'lineup' && k === 'Enter' && state.movies.length && !document.activeElement.closest('.card')) openDetail(state.movies[0].id);
  });

  // ------------------------------------------------------------ boot

  subscribe('host', (s) => {
    state = s;
    if (firstState) {
      firstState = false;
      if (!s.connection.configured) {
        welcome = true;
        openSettings('connection');
      }
    }
    render();
  });
  show('lineup');
})();
