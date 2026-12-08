/* Live page: player, show name, listener count (from the radio server every 10 s) and the gallery (from the editor).
   Nothing plays until someone presses play. Off air the stream plays the standby loop. */
(() => {
  const api = window.TexturesAPI;
  const cfg = api.config || {};
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const img = v => { const s = String(v || ''); if (/^assets\/(gallery\/|bg\/)?[\w.-]+$/i.test(s)) return s; try { return new URL(s).protocol === 'https:' ? s : ''; } catch { return ''; } };
  const PLAY = '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>';
  const PAUSE = '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/>';

  // "TEXTURES · 8 DEC · Show title": same as the radio server; never shows a sign-in email.
  const showDate = when => new Date(when || Date.now()).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi'}).toUpperCase();
  function stationTitle(title, when) {
    const t0 = String(title || '').trim();
    if (/^TEXTURES · /.test(t0)) return t0;
    const date = showDate(when);
    let t = t0.replace(/^textures\b[\s·:|–-]*/i, '').trim();
    if (t.toUpperCase() === date) t = '';
    return ['TEXTURES', date, t].filter(Boolean).join(' · ');
  }
  const djName = d => (d && !String(d).includes('@') ? String(d) : '');

  // ---------------------------------------------------------------- player
  const audio = new Audio();
  audio.preload = 'none';
  const saver = $('saver');
  saver.checked = localStorage.getItem('textures-saver') === '1';
  const src = () => {
    const main = cfg.streamUrl || '';
    const lite = cfg.liteUrl || main.replace(/\/live$/, '/lite');
    return `${saver.checked && lite ? lite : main}?t=${Date.now()}`;
  };
  const icon = on => { $('playicon').innerHTML = on ? PAUSE : PLAY; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play the live stream'); };
  function stop() { audio.pause(); audio.removeAttribute('src'); audio.load(); icon(false); }
  function play() {
    if (!cfg.streamUrl) return;
    audio.src = src();
    $('hint').textContent = 'Connecting…';
    audio.play().then(() => { icon(true); $('hint').textContent = ''; }).catch(() => { icon(false); $('hint').textContent = 'Couldn’t start the stream. Press play to try again.'; });
  }
  $('play').addEventListener('click', () => (audio.paused ? play() : stop()));
  saver.addEventListener('change', () => { localStorage.setItem('textures-saver', saver.checked ? '1' : '0'); if (!audio.paused) play(); });
  // A dropped mobile connection: try again a few times rather than going silent.
  let retries = 0;
  audio.addEventListener('playing', () => { retries = 0; });
  audio.addEventListener('error', () => { if (audio.getAttribute('src') && retries++ < 5) setTimeout(play, 2000 * retries); });

  // ---------------------------------------------------------------- status + listener count
  let wasLive = null;
  async function poll() {
    let s;
    try { s = await api.live(); } catch { s = {live: false}; }
    $('state').classList.toggle('on', !!s.live);
    $('statetext').textContent = s.live ? 'Live now' : 'Off air';
    $('title').textContent = s.live ? stationTitle(s.title, s.since) : 'Textures';
    $('sub').textContent = s.live ? (djName(s.dj) ? `with ${djName(s.dj)}` : 'Live from Nairobi') : 'Back on Tuesday at 19:00 EAT. Press play for the standby loop.';
    const n = Number(s.listeners) || 0;
    $('count').textContent = s.live ? String(n) : '–';
    $('countlabel').textContent = s.live ? (n === 1 ? 'person listening' : 'listening now') : 'off air';
    $('since').textContent = s.live && s.since ? `On air since ${new Date(s.since).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi'})} EAT` : '';
    document.title = s.live ? `● ${stationTitle(s.title, s.since)}` : 'Textures · Live';
    wasLive = !!s.live;
  }
  poll();
  setInterval(() => { if (!document.hidden) poll(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

  // ---------------------------------------------------------------- gallery
  let photos = [];
  async function gallery() {
    try { photos = (await api.load()).gallery || []; } catch { photos = []; }
    $('gallery-list').innerHTML = photos.length ? `<div class="tiles">${photos.map((g, i) => `<figure class="tile" style="margin:0 -1px -1px 0">
        <div class="pic"><button type="button" data-photo="${i}" aria-label="Open photo: ${esc(g.caption)}"><img class="mono-img" src="${esc(img(g.thumb) || img(g.image))}" alt="${esc(g.caption)}" loading="lazy" decoding="async"></button></div>
        <figcaption class="cap"><h3>${esc(g.caption)}</h3><p>${esc(g.place)}</p></figcaption></figure>`).join('')}</div>`
      : '<p class="empty">Photos from the sessions will appear here.</p>';
  }
  gallery();
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-photo]');
    if (!p) return;
    const g = photos[Number(p.dataset.photo)];
    $('viewer-img').src = img(g.image) || img(g.thumb);
    $('viewer-img').alt = g.caption || '';
    $('viewer-cap').textContent = [g.caption, g.place, g.credit && `Photo: ${g.credit}`].filter(Boolean).join(' · ');
    $('viewer').showModal();
  });
  $('viewer-close').addEventListener('click', () => $('viewer').close());
  $('viewer').addEventListener('click', e => { if (e.target === $('viewer')) $('viewer').close(); });
})();
