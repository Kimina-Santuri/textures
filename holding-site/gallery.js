/* Gallery page: the published photos from the editor's Gallery tab, in rows of different widths
   (3 to a row on computers, 2 on phones). Tap a photo for full screen; swipe, arrow keys or buttons for the next. */
(() => {
  const api = window.TexturesAPI;
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const img = v => { const s = String(v || ''); if (/^assets\/(bg\/)?[\w.-]+$/i.test(s)) return s; try { return new URL(s).protocol === 'https:' ? s : ''; } catch { return ''; } };
  const widths = [1, 1.35, .8, 1.15, .9, 1.25];
  let photos = [];

  function draw() {
    const per = innerWidth < 640 ? 2 : 3;
    if (!photos.length) { $('grid').innerHTML = '<p class="empty">Photos from the sessions will appear here.</p>'; return; }
    let html = '';
    for (let i = 0; i < photos.length; i += per) {
      html += '<div class="row">' + photos.slice(i, i + per).map((g, k) => {
        const n = i + k;
        return `<button type="button" class="ph" data-i="${n}" style="--grow:${widths[n % widths.length]}" aria-label="Open photo ${n + 1} of ${photos.length}${g.caption ? `: ${esc(g.caption)}` : ''}">
          <img src="${esc(img(g.thumb) || img(g.image))}" alt="${esc(g.caption)}" loading="lazy" decoding="async"></button>`;
      }).join('') + '</div>';
    }
    $('grid').innerHTML = html;
  }

  let at = 0;
  function show(i) {
    at = (i + photos.length) % photos.length;
    const g = photos[at];
    $('boximg').src = img(g.image) || img(g.thumb);
    $('boximg').alt = g.caption || '';
    $('boxcap').textContent = [g.caption, g.place, g.credit && `Photo: ${g.credit}`].filter(Boolean).join(' · ');
    const pre = new Image(); pre.src = img(photos[(at + 1) % photos.length].image);   // next one ready
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.ph');
    if (b) { show(Number(b.dataset.i)); $('box').showModal(); }
  });
  $('prev').onclick = () => show(at - 1);
  $('next').onclick = () => show(at + 1);
  $('close').onclick = () => $('box').close();
  $('box').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
  let x0 = null;
  $('box').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, {passive: true});
  $('box').addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
  });

  let per = innerWidth < 640 ? 2 : 3;
  addEventListener('resize', () => { const p = innerWidth < 640 ? 2 : 3; if (p !== per) { per = p; draw(); } });
  api.load().then(d => { photos = (d.gallery || []).filter(g => img(g.image) || img(g.thumb)); draw(); })
    .catch(() => { $('grid').innerHTML = '<p class="empty">Couldn’t load the photos right now.</p>'; });
})();
