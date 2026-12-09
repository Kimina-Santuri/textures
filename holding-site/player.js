/* Textures: one player for songs and mixes (Mixes and Artists pages). A black bar at the bottom of the screen with
   play/pause, a scrub bar, time and download. Nothing loads until someone presses play (preload none), so browsing
   the list costs almost no data. Exposes TexturesPlayer.rows(list, artistsById) and TexturesPlayer.bind(root, list). */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const audioOk = v => { try { const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const imgOk = v => { const s = String(v || ''); if (/^assets\/[\w./-]+$/i.test(s)) return s; try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const day = d => { const t = new Date(`${d}T12:00:00+03:00`); return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi'}); };
  const clock = s => { if (!Number.isFinite(s)) return '–:––'; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const ICON = {play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/>'};
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

  // Who made it: linked artist profiles first (to their page), otherwise the plain text.
  function credit(m, artistsById = new Map()) {
    const linked = (m.artistIds || []).map(id => artistsById.get(id)).filter(Boolean);
    if (linked.length) return linked.map(a => `<a href="artists.html?a=${encodeURIComponent(a.id)}">${esc(a.name)}</a>`).join(' · ');
    return esc(m.artist || '');
  }
  function rows(list, artistsById) {
    return list.map((m, i) => {
      const src = audioOk(m.audioUrl), pic = imgOk(m.artwork);
      return `<li class="mix" data-id="${esc(m.id)}">
        ${src ? `<button class="mplay" type="button" data-play="${esc(m.id)}" aria-label="Play ${esc(m.title)}">${svg('play')}</button>` : `<span class="mplay off" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>`}
        ${pic ? `<img class="mart" src="${esc(pic)}" alt="" loading="lazy" decoding="async">` : ''}
        <div class="mi"><h2>${esc(m.title)}</h2><p>${credit(m, artistsById)}</p></div>
        <span class="mk">${m.kind === 'track' ? 'Track' : 'Mix'}</span>
        <span class="md">${esc(day(m.date))}</span>
        <span class="ml">${esc(m.duration || '')}</span>
        ${src ? `<a class="mdl" href="${esc(src)}" download aria-label="Download ${esc(m.title)}">↓</a>` : '<span class="mdl"></span>'}
        ${m.description ? `<details class="mdesc"><summary>Notes</summary><p>${esc(m.description)}</p></details>` : ''}
      </li>`;
    }).join('');
  }

  // Mixes page: everything after the featured mix as a wall of square tiles (like the Gallery), newest first. The
  // cover fills the tile (or the type on black without one); title, who and date sit over the bottom.
  function tiles(list, artistsById) {
    return list.map(m => {
      const src = audioOk(m.audioUrl), pic = imgOk(m.artwork);
      return `<article class="mtile" data-id="${esc(m.id)}">
        ${pic ? `<img src="${esc(pic)}" alt="" loading="lazy" decoding="async">` : `<div class="tnone" aria-hidden="true">${m.kind === 'track' ? 'Track' : 'Mix'}</div>`}
        <div class="tcap"><h2>${esc(m.title)}</h2><p>${credit(m, artistsById)}</p><p class="tmeta">${esc([day(m.date), m.duration].filter(Boolean).join(' · '))}</p></div>
        ${src ? `<button class="tplay" type="button" data-play="${esc(m.id)}" aria-label="Play ${esc(m.title)}">${svg('play')}</button>` : ''}
      </article>`;
    }).join('');
  }

  // The featured mix at the top of the Mixes page: a big cover, the title, who played and a big play button.
  function feature(m, artistsById) {
    const src = audioOk(m.audioUrl), pic = imgOk(m.artwork);
    return `<article class="mfeat" data-id="${esc(m.id)}">
      <div class="fcover">${pic ? `<img src="${esc(pic)}" alt="${esc(m.title)} cover" decoding="async" fetchpriority="high">` : ''}</div>
      <div class="finfo">
        <p class="flabel">Latest ${m.kind === 'track' ? 'track' : 'mix'}</p>
        <h2>${esc(m.title)}</h2>
        <p class="fwho">${credit(m, artistsById)}</p>
        <p class="fmeta">${esc([day(m.date), m.duration].filter(Boolean).join(' · '))}</p>
        <div class="facts">
          ${src ? `<button class="fplay" type="button" data-play="${esc(m.id)}" aria-label="Play ${esc(m.title)}">${svg('play')}</button>` : ''}
          ${src ? `<a class="fdl" href="${esc(src)}" download>Download</a>` : ''}
        </div>
        ${m.description ? `<details class="mdesc"><summary>Notes</summary><p>${esc(m.description)}</p></details>` : ''}
      </div></article>`;
  }

  // ---------------------------------------------------------------- the bar
  let bar, audio, items = new Map(), currentId = null, seeking = false;
  function ensureBar() {
    if (bar) return;
    bar = document.createElement('div');
    bar.className = 'player';
    bar.hidden = true;
    bar.innerHTML = `<button class="pp" type="button" aria-label="Pause">${svg('pause')}</button>
      <div class="pt"><img alt="" hidden><div><b></b><span></span></div></div>
      <label class="ps"><span class="sr">Position</span><input type="range" min="0" max="1000" value="0" step="1"></label>
      <span class="pc">0:00 / –:––</span>
      <a class="pd" download aria-label="Download">↓</a>
      <button class="px" type="button" aria-label="Close player">×</button>`;
    document.body.append(bar);
    audio = new Audio();
    audio.preload = 'none';
    const range = bar.querySelector('input');
    const time = () => { bar.querySelector('.pc').textContent = `${clock(audio.currentTime)} / ${clock(audio.duration)}`; if (!seeking && audio.duration) range.value = Math.round(audio.currentTime / audio.duration * 1000); };
    audio.addEventListener('timeupdate', time);
    audio.addEventListener('loadedmetadata', time);
    audio.addEventListener('play', sync); audio.addEventListener('pause', sync); audio.addEventListener('ended', sync);
    audio.addEventListener('error', () => { bar.querySelector('.pt span').textContent = 'Couldn’t play this one. Check the connection.'; sync(); });
    range.addEventListener('input', () => { seeking = true; if (audio.duration) bar.querySelector('.pc').textContent = `${clock(range.value / 1000 * audio.duration)} / ${clock(audio.duration)}`; });
    range.addEventListener('change', () => { if (audio.duration) audio.currentTime = range.value / 1000 * audio.duration; seeking = false; });
    bar.querySelector('.pp').onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
    bar.querySelector('.px').onclick = () => { audio.pause(); audio.removeAttribute('src'); audio.load(); currentId = null; bar.hidden = true; document.body.classList.remove('has-player'); sync(); };
    // Phones: lock-screen controls.
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => audio.play().catch(() => {}));
      navigator.mediaSession.setActionHandler('pause', () => audio.pause());
      try { navigator.mediaSession.setActionHandler('seekto', e => { audio.currentTime = e.seekTime; }); } catch { /* older phones */ }
    }
  }
  function sync() {
    const playing = audio && !audio.paused;
    if (bar) { bar.querySelector('.pp').innerHTML = svg(playing ? 'pause' : 'play'); bar.querySelector('.pp').setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
    document.querySelectorAll('[data-play]').forEach(b => {
      const on = playing && b.dataset.play === currentId;
      b.innerHTML = svg(on ? 'pause' : 'play');
      b.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${items.get(b.dataset.play)?.title || ''}`);
      b.closest('.mix, .mfeat, .mtile')?.classList.toggle('now', b.dataset.play === currentId);
    });
  }
  function play(id) {
    ensureBar();
    const m = items.get(id);
    const src = m && audioOk(m.audioUrl);
    if (!src) return;
    if (currentId === id) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
    currentId = id;
    window.TexturesAPI?.count?.('play', `mix:${id}`);
    audio.src = src;
    audio.play().catch(() => {});
    bar.hidden = false;
    document.body.classList.add('has-player');
    bar.querySelector('.pt b').textContent = m.title;
    bar.querySelector('.pt span').textContent = m.artistNames || m.artist || '';
    bar.querySelector('.pd').href = src;
    const pic = imgOk(m.artwork), cover = bar.querySelector('.pt img');
    cover.hidden = !pic;
    if (pic) cover.src = pic; else cover.removeAttribute('src');
    // Lock screen and notification: title, artist and the cover (phones show it big).
    if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({title: m.title, artist: m.artistNames || m.artist || '', album: 'Textures',
      artwork: pic ? [{src: new URL(pic, location.href).href, sizes: '512x512'}] : []});
    sync();
  }
  function bind(root, list, artistsById = new Map()) {
    for (const m of list) items.set(m.id, {...m, artistNames: (m.artistIds || []).map(id => artistsById.get(id)?.name).filter(Boolean).join(', ')});
    root.addEventListener('click', e => { const b = e.target.closest('[data-play]'); if (b) play(b.dataset.play); });
    sync();
  }
  window.TexturesPlayer = {rows, tiles, feature, bind, play};
})();
