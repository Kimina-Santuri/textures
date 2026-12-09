/* Live page: a big Listen live button, the show name and the listener count (from the radio server every 10 s).
   Nothing plays until someone presses play. Off air the stream plays the standby loop. */
(() => {
  const api = window.TexturesAPI;
  const cfg = api.config || {};
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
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
  // Off air the button says so (pressing it still plays the off-air music).
  let onAir = false;
  const icon = on => { $('playicon').innerHTML = on ? PAUSE : PLAY; $('playtext').textContent = on ? 'Pause' : onAir ? 'Listen live' : 'Off air'; $('play').classList.toggle('playing', on); $('play').classList.toggle('offair', !onAir); $('play').setAttribute('aria-label', on ? 'Pause' : onAir ? 'Listen live' : 'Off air: play the off-air music'); };
  function stop() { audio.pause(); audio.removeAttribute('src'); audio.load(); icon(false); }
  function play() {
    if (!cfg.streamUrl) return;
    audio.src = src();
    $('hint').textContent = 'Connecting…';
    audio.play().then(() => { icon(true); $('hint').textContent = ''; }).catch(() => { icon(false); $('hint').textContent = 'Couldn’t start the stream. Press the button to try again.'; });
  }
  $('play').addEventListener('click', () => { if (audio.paused) { window.TexturesAPI?.count?.('play', onAir ? 'live' : 'offair'); play(); } else stop(); });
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
    onAir = !!s.live;
    if (audio.paused) icon(false);
    $('statetext').textContent = s.live ? 'Live now' : 'Off air';
    $('title').textContent = s.live ? stationTitle(s.title, s.since) : 'Textures';
    $('sub').textContent = s.live ? (s.reconnecting ? 'Back in a moment: the host is reconnecting. Keep listening.' : djName(s.dj) ? `with ${djName(s.dj)}` : 'Live from Nairobi') : s.offair ? `Off air: playing ${[s.offair.title && `“${s.offair.title}”`, s.offair.artist && `by ${s.offair.artist}`].filter(Boolean).join(' ')}. Back on Tuesday at 19:00 EAT.` : 'Back on Tuesday at 19:00 EAT.';
    const n = Number(s.listeners) || 0;
    $('count').textContent = s.live ? String(n) : '–';
    $('count').parentElement.hidden = !s.live;   // off air: the button already says so
    $('countlabel').textContent = s.live ? (n === 1 ? 'person listening' : 'listening now') : 'off air';
    $('since').textContent = s.live && s.since ? `On air since ${new Date(s.since).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi'})} EAT` : '';
    document.title = s.live ? `● ${stationTitle(s.title, s.since)}` : 'Textures · Live';
    wasLive = !!s.live;
  }
  // Today's poster (set in the editor's Go live tab), checked every minute so a mid-show change appears.
  const img = v => { const t = String(v || ''); if (/^assets\/(bg\/)?[\w.-]+$/i.test(t)) return t; try { return new URL(t).protocol === 'https:' ? t : ''; } catch { return ''; } };
  async function poster() {
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    let url = '';
    try { const d = await api.load(); const sh = (d.shows || []).find(x => x.date === today && img(x.poster)); url = sh ? img(sh.poster) : ''; } catch {}
    const fig = $('poster');
    if (url && $('posterimg').getAttribute('src') !== url) $('posterimg').src = url;
    fig.hidden = !url;
    document.body.classList.toggle('has-poster', !!url);
  }
  poster();
  setInterval(() => { if (!document.hidden) poster(); }, 60000);
  poll();
  setInterval(() => { if (!document.hidden) poll(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

})();
