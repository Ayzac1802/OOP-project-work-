// Shared helpers for the projector screen and the phone voting page.
window.MN = (() => {
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const title = (m) => (m.info && m.info.title) || m.name.replace(/\s*\(\d{4}\)\s*$/, '');
  const year = (m) => (m.info && m.info.year) || (m.name.match(/\((\d{4})\)\s*$/) || [])[1] || '';

  function posterHTML(m) {
    const img = m.info && m.info.poster;
    return `<div class="poster">
      <div class="fallback">${m.loading && !img ? '<div class="spinner"></div>' : esc(title(m))}</div>
      ${img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
    </div>`;
  }

  function metaHTML(m) {
    const i = m.info || {};
    const parts = [];
    if (year(m)) parts.push(`<span>${esc(year(m))}</span>`);
    if (i.runtime) parts.push(`<span>${Math.floor(i.runtime / 60)}h ${String(i.runtime % 60).padStart(2, '0')}m</span>`);
    if (i.genres && i.genres.length) parts.push(`<span>${esc(i.genres.join(' · '))}</span>`);
    if (i.rating) parts.push(`<span class="rating">★ ${esc(i.rating)}</span>`);
    return parts.join('');
  }

  /** Subscribes to live state via Server-Sent Events (auto-reconnects). */
  function subscribe(role, onState) {
    const url = `/api/events${role ? `?role=${role}` : ''}`;
    const es = new EventSource(url);
    es.onmessage = (e) => onState(JSON.parse(e.data));
    return es;
  }

  async function api(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  return { esc, title, year, posterHTML, metaHTML, subscribe, api };
})();
