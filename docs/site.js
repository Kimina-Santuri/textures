/* Textures public site: content from TexturesAPI (Supabase), the live bar from the radio server's status feed.
   Nothing plays until someone presses play. Images are greyscale by CSS; the stored files stay as uploaded. */
(() => {
  const api = window.TexturesAPI;
  const cfg = api.config || {};
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  // Only our own assets, the Supabase images bucket, or https images; anything else is dropped.
  const img = v => {
    const s = String(v || '');
    if (/^assets\/(gallery\/)?[\w.-]+$/i.test(s)) return s;
    try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
  };
  const link = v => { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const day = (d, opts = {weekday: 'short', day: 'numeric', month: 'short'}) => {
    const t = new Date(`${d}T12:00:00+03:00`);
    return Number.isNaN(t.getTime()) ? 'Date tbc' : t.toLocaleDateString('en-GB', {...opts, timeZone: 'Africa/Nairobi'});
  };
  const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
  const tags = t => String(t || '').split('/').map(x => x.trim()).filter(Boolean);
  const picture = (src, alt) => src ? `<img class="mono-img" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : '<div class="mono-img"></div>';
  const PLAY = '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>';
  const PAUSE = '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/>';

  // ---------------------------------------------------------------- content
  async function render() {
    let d;
    try { d = await api.load(); } catch (e) { if ($('featured')) $('featured').innerHTML = `<p class="empty">Couldn’t load the programme right now. ${esc(e.message)}</p>`; return; }
    const st = d.station || {};
    if (st.tagline) $('tagline').textContent = st.tagline;
    if (st.hours) $('hours').textContent = st.hours;
    $('intro').textContent = st.intro || 'An artist-led collective exploring electronic music, experimental sound, live performance and beats.';
    $('facts').innerHTML = `<p class="kicker">Live</p><p>${esc(st.hours || 'Every Tuesday · 19:00–22:00 EAT')}</p><p class="kicker">From</p><p>Nairobi, Kenya</p>`;

    // The next livestream's poster from the Go live tab, beside the Listen live button (above it on phones).
    const lp = api.livePoster(d.shows);
    if ($('hposter')) {
      $('hposter').hidden = !lp;
      document.body.classList.toggle('has-hposter', !!lp);
      if (lp) {
        if ($('hposterimg').getAttribute('src') !== lp.poster) $('hposterimg').src = lp.poster;
      }
      posterInfo = lp;
      paintPosterCap();
    }

    const upcoming = d.shows.filter(s => !s.date || s.date >= today);
    const feat = upcoming.find(s => s.featured) || upcoming[0] || d.shows.find(s => s.featured);
    if ($('featured')) $('featured').innerHTML = feat ? `<div class="feature">
        <div class="art">${picture(img(feat.poster), `Poster for ${feat.title}`)}</div>
        <div class="info">
          <span class="kicker">${feat.date === today ? 'Tonight' : 'Next on Textures'}</span>
          <h3>${esc(feat.title)}</h3>
          <span class="who">${esc(feat.artist)}</span>
          <span class="when">${esc(day(feat.date, {weekday: 'long', day: 'numeric', month: 'long'}))} · ${esc(feat.start || '19:00')}–${esc(feat.end || '22:00')} EAT</span>
          ${feat.description ? `<p>${esc(feat.description)}</p>` : ''}
          <div class="tags">${tags(feat.tags).map(t => `<span>${esc(t)}</span>`).join('')}</div>
        </div></div>` : '<p class="empty">The next show will be announced soon.</p>';

    if ($('schedule-list')) $('schedule-list').innerHTML = upcoming.length ? `<ol class="schedule">${upcoming.map(s => `<li>
        <span class="d">${esc(day(s.date))}</span><span class="t">${esc(s.start || '19:00')}–${esc(s.end || '22:00')}</span>
        <span class="ti">${esc(s.title)}<small>${esc(s.artist)}</small></span><span class="tg">${esc(tags(s.tags).slice(0, 2).join(' / '))}</span></li>`).join('')}</ol>`
      : '<p class="empty">No upcoming shows listed yet.</p>';

    if ($('mix-list')) $('mix-list').innerHTML = d.mixes.length ? `<div class="tiles">${d.mixes.map(m => `<article class="tile">
        <div class="pic cover">${picture(img(m.artwork), '')}</div>
        ${m.audioUrl ? `<button class="playmix" type="button" data-mix="${esc(m.id)}" aria-label="Play ${esc(m.title)}"><svg viewBox="0 0 24 24" aria-hidden="true">${PLAY}</svg></button>` : ''}
        <div class="cap"><h3>${esc(m.title)}</h3><p>${esc(m.artist)}${m.duration ? ` · ${esc(m.duration)}` : ''}</p><p>${esc(day(m.date, {day: 'numeric', month: 'short', year: 'numeric'}))}</p></div></article>`).join('')}</div>`
      : '<p class="empty">Recordings of past shows will appear here.</p>';
    mixes = new Map(d.mixes.map(m => [m.id, m]));
    // The latest mix (newest with a cover, else newest with audio), large, played through the live bar's player so
    // the stream and the mix never play at once.
    const lead = d.mixes.find(m => m.artwork && m.audioUrl) || d.mixes.find(m => m.audioUrl);
    if ($('latest') && lead && window.TexturesPlayer) {
      $('latest-mix').innerHTML = TexturesPlayer.feature(lead, new Map(d.artists.map(a => [a.id, a])));
      // A progress bar under the buttons while this mix is loaded (tap or drag to jump, arrow keys too).
      $('latest-mix').querySelector('.facts')?.insertAdjacentHTML('afterend', `<div class="hprog" data-for="${esc(lead.id)}" hidden>
        <span class="ht0">0:00</span><div class="hbar" role="slider" tabindex="0" aria-label="Position in ${esc(lead.title)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><span class="ht1"></span></div>`);
      latestId = lead.id;
      $('latest').hidden = false;
      paintProgress();
      icon(!audio.paused);
    }

    if ($('artist-list')) $('artist-list').innerHTML = d.artists.length ? `<div class="tiles">${d.artists.map(a => `<article class="tile">
        <div class="pic">${picture(img(a.photo), a.name)}</div>
        <div class="cap"><h3>${esc(a.name)}</h3><p>${esc(a.role)}</p><p>${esc(a.location)}</p>${link(a.website) ? `<a class="more" href="${esc(link(a.website))}" rel="noopener" target="_blank">Website</a>` : ''}</div></article>`).join('')}</div>`
      : '<p class="empty">The roster is coming soon.</p>';

    if ($('gallery-list')) $('gallery-list').innerHTML = d.gallery.length ? `<div class="tiles">${d.gallery.map((g, i) => `<figure class="tile" style="margin:0 -1px -1px 0">
        <div class="pic"><button type="button" data-photo="${i}" aria-label="Open photo: ${esc(g.caption)}">${picture(img(g.thumb) || img(g.image), g.caption)}</button></div>
        <figcaption class="cap"><h3>${esc(g.caption)}</h3><p>${esc(g.place)}${g.date ? ` · ${esc(day(g.date, {month: 'short', year: 'numeric'}))}` : ''}</p></figcaption></figure>`).join('')}</div>`
      : '<p class="empty">Photos from the sessions will appear here.</p>';
    photos = d.gallery;
  }
  let mixes = new Map();
  let photos = [];

  document.addEventListener('click', e => {
    const p = e.target.closest('[data-photo]');
    if (p) {
      const g = photos[Number(p.dataset.photo)];
      $('viewer-img').src = img(g.image) || img(g.thumb);
      $('viewer-img').alt = g.caption || '';
      $('viewer-cap').textContent = [g.caption, g.place, g.credit && `Photo: ${g.credit}`].filter(Boolean).join(' · ');
      $('viewer').showModal();
      return;
    }
    const m = e.target.closest('[data-mix], [data-play]');
    if (m) playMix(mixes.get(m.dataset.mix || m.dataset.play));
  });
  if ($('viewer')) $('viewer-close').addEventListener('click', () => $('viewer').close());
  if ($('viewer')) $('viewer').addEventListener('click', e => { if (e.target === $('viewer')) $('viewer').close(); });

  // ---------------------------------------------------------------- player (live stream or a mix)
  const audio = new Audio();
  audio.preload = 'none';
  let mode = 'live';            // 'live' or a mix id
  let latestId = null;          // the home page's latest mix (has a progress bar)
  let status = {live: false};
  let posterInfo = null;        // the next livestream's poster (render sets it; the caption follows the live status)
  function paintPosterCap() {
    const lp = posterInfo;
    if (!lp || !$('hpostercap')) return;
    $('hpostercap').textContent = lp.date === today ? (status.live ? '● On air now' : 'Tonight on Textures') : `Next on Textures · ${day(lp.date, {weekday: 'long', day: 'numeric', month: 'long'})}`;
  }
  const saver = $('saver');
  saver.checked = localStorage.getItem('textures-saver') === '1';
  const streamSrc = () => {
    const main = cfg.streamUrl || '';
    const lite = cfg.liteUrl || main.replace(/\/live$/, '/lite');
    return `${saver.checked && lite ? lite : main}?t=${Date.now()}`;   // fresh connection: start at "now"
  };
  const icon = on => {
    // The latest-mix button shows pause only while that mix plays.
    document.querySelectorAll('[data-play]').forEach(b => { const me = on && mode === b.dataset.play; b.innerHTML = me ? `<svg viewBox="0 0 24 24" aria-hidden="true">${PAUSE}</svg>` : `<svg viewBox="0 0 24 24" aria-hidden="true">${PLAY}</svg>`; b.closest('.mfeat')?.classList.toggle('now', me); });
    $('playicon').innerHTML = on ? PAUSE : PLAY; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play the live stream');
    // Off air the button says so (pressing it still plays the off-air music).
    if ($('heroplay')) { $('heroicon').innerHTML = on ? PAUSE : PLAY; $('herotext').textContent = on ? 'Pause' : status.live ? 'Listen live' : 'Off air'; $('heroplay').classList.toggle('playing', on); $('heroplay').classList.toggle('offair', !status.live); $('heroplay').setAttribute('aria-label', on ? 'Pause' : status.live ? 'Listen live' : 'Off air: play the off-air music'); }
  };
  function stop() { audio.pause(); audio.removeAttribute('src'); audio.load(); icon(false); paintBar(); }
  function playLive() {
    if (!cfg.streamUrl) return;
    mode = 'live'; audio.src = streamSrc();
    audio.play().then(() => icon(true)).catch(() => { $('nowplaying').textContent = 'Couldn’t start the stream. Try again.'; });
    paintBar();
  }
  function playMix(m) {
    if (!m?.audioUrl) return;
    // A mix pauses and resumes where it was (the live stream always restarts at "now").
    if (mode === m.id && !audio.paused) { audio.pause(); icon(false); return; }
    if (mode !== m.id || audio.getAttribute('src') !== m.audioUrl) { mode = m.id; audio.src = m.audioUrl; api.count?.('play', `mix:${m.id}`); }
    audio.play().then(() => icon(true)).catch(() => {});
    paintBar();
  }
  $('play').addEventListener('click', () => { if (!audio.paused) { if (mode === 'live') stop(); else { audio.pause(); icon(false); } } else if (mode !== 'live' && mixes.get(mode)) playMix(mixes.get(mode)); else { api.count?.('play', status.live ? 'live' : 'offair'); playLive(); } });
  if ($('heroplay')) $('heroplay').addEventListener('click', () => $('play').click());
  saver.addEventListener('change', () => {
    localStorage.setItem('textures-saver', saver.checked ? '1' : '0');
    if (!audio.paused && mode === 'live') playLive();
  });
  audio.addEventListener('ended', () => { icon(false); paintBar(); });

  // Home page latest-mix progress bar.
  const clock = t => { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s2 = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s2}` : `${m}:${s2}`; };
  function paintProgress() {
    const box = document.querySelector('.hprog');
    if (!box) return;
    const on = mode === latestId && !!audio.getAttribute('src');
    box.hidden = !on;
    if (!on) return;
    const d = audio.duration, t = audio.currentTime, pc = isFinite(d) && d > 0 ? t / d * 100 : 0;
    box.querySelector('i').style.width = pc + '%';
    box.querySelector('.ht0').textContent = clock(t);
    box.querySelector('.ht1').textContent = isFinite(d) && d > 0 ? clock(d) : '';
    box.querySelector('.hbar').setAttribute('aria-valuenow', Math.round(pc));
    box.querySelector('.hbar').setAttribute('aria-valuetext', `${clock(t)} of ${clock(d)}`);
  }
  ['timeupdate', 'loadedmetadata', 'durationchange', 'seeked', 'play', 'pause', 'emptied'].forEach(ev => audio.addEventListener(ev, paintProgress));
  const seekTo = pc => { if (mode === latestId && isFinite(audio.duration)) { audio.currentTime = Math.min(Math.max(pc, 0), 1) * audio.duration; paintProgress(); } };
  document.addEventListener('pointerdown', e => {
    const bar = e.target.closest?.('.hbar');
    if (!bar) return;
    const at = ev => { const r = bar.getBoundingClientRect(); seekTo((ev.clientX - r.left) / r.width); };
    at(e); bar.setPointerCapture?.(e.pointerId);
    const move = ev => at(ev), up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); };
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up);
  });
  document.addEventListener('keydown', e => {
    if (!e.target.closest?.('.hbar') || !isFinite(audio.duration)) return;
    const step = {ArrowRight: 30, ArrowLeft: -30, ArrowUp: 300, ArrowDown: -300}[e.key];
    if (step) { e.preventDefault(); seekTo((audio.currentTime + step) / audio.duration); }
  });

  // "TEXTURES · 8 DEC · Show title" (same as the radio server); never shows a sign-in email.
  const showDate = when => new Date(when || Date.now()).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi'}).toUpperCase();
  function stationTitle(title, when) {
    const t0 = String(title || '').trim();
    if (/^TEXTURES · /.test(t0)) return t0;
    const date = showDate(when);
    let t = t0.replace(/^textures\b[\s·:|–-]*/i, '').trim();
    if (t.toUpperCase() === date) t = '';
    return ['TEXTURES', date, t].filter(Boolean).join(' · ');
  }
  function paintBar() {
    const playingMix = mode !== 'live' && !audio.paused ? mixes.get(mode) : null;
    $('onair').classList.toggle('live', !!status.live);
    $('onairtext').textContent = status.live ? 'Live now' : 'Off air';
    if (playingMix) $('nowplaying').innerHTML = `<b>Mix</b> · ${esc(playingMix.title)} · ${esc(playingMix.artist)}`;
    else if (status.live && status.reconnecting) $('nowplaying').innerHTML = `<b>${esc(stationTitle(status.title, status.since))}</b> · back in a moment`;
    else if (status.live) $('nowplaying').innerHTML = `<b>${esc(stationTitle(status.title, status.since))}</b>${status.dj && !String(status.dj).includes('@') ? ` · ${esc(status.dj)}` : ''}`;
    else if (status.offair) $('nowplaying').innerHTML = `<b>Off air</b> · ${esc([status.offair.title, status.offair.artist].filter(Boolean).join(' · '))}`;
    else $('nowplaying').textContent = 'Back on Tuesday at 19:00 EAT';
    $('listeners').textContent = status.live && status.listeners ? `${status.listeners} listening` : '';
    if ($('heronote')) $('heronote').textContent = status.live ? `● Live now${status.listeners ? ` · ${status.listeners} listening` : ''}` : status.offair ? `Off air · ${[status.offair.title, status.offair.artist].filter(Boolean).join(' · ')}` : 'Off air · standby loop';
    // Off air you can still press play: the stream plays the standby loop, and the show starts on its own.
    $('play').disabled = !cfg.streamUrl && !playingMix;
  }
  async function poll() {
    try { status = await api.live(); } catch { status = {live: false}; }
    paintBar();
    paintPosterCap();
    if (audio.paused) icon(false);
  }


  render();
  poll();
  setInterval(() => { if (!document.hidden) poll(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  api.onChange(() => render());
})();
