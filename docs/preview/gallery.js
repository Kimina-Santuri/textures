/* Gallery: photographs from Textures nights, styled by each design. Archive photos are placeholders. */
(() => {
  const {esc: e, safeImage, date} = Textures;
  // Each design names the gallery in its own voice.
  const headings = {
    night: ['From the room', 'Photographs / sessions'],
    print: ['Caught on film.', 'From the nights'],
    field: ['Photographs.', 'Plates from recent sessions'],
    signal: ['In the room', 'Photographs'],
    ground: ['Gathered.', 'From the floor'],
  };
  const published = data => (data.gallery || []).filter(g => g.published);

  function section(data, look) {
    const items = published(data);
    if (!items.length) return '';
    const [title, sub] = headings[look] || ['Gallery', 'Photographs'];
    const tiles = items.map((g, i) => `<li class="gallery-item"><button class="gallery-open" type="button" data-gallery="${e(g.id)}" aria-label="Open photo ${i + 1} of ${items.length}: ${e(g.caption)}"><img src="${e(safeImage(g.thumb || g.image))}" alt="${e(g.caption)}" loading="lazy" decoding="async"></button><p class="gallery-caption"><span class="gallery-number">${String(i + 1).padStart(2, '0')}</span>${e(g.caption)}<small>${e([g.place, g.date ? date(g.date, {month: 'short', year: 'numeric'}) : '', g.credit ? 'Photo: ' + g.credit : ''].filter(Boolean).join(' · '))}</small></p></li>`).join('');
    return `<section id="gallery" class="gallery" aria-labelledby="gallery-title"><div class="gallery-heading"><h2 id="gallery-title">${e(title)}</h2><span>${e(sub)}</span></div><ul class="gallery-grid">${tiles}</ul><p class="gallery-note">Existing archive photographs used as placeholders; they don't show confirmed Textures events or line-ups.</p></section>`;
  }

  function open(data, id) {
    const items = published(data);
    let at = items.findIndex(g => g.id === id);
    if (at < 0) return;
    document.getElementById('gallery-dialog')?.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'gallery-dialog';
    dialog.className = 'gallery-dialog';
    dialog.setAttribute('aria-label', 'Photograph');
    const show = () => {
      const g = items[at];
      dialog.innerHTML = `<form method="dialog"><button class="close-dialog" aria-label="Close photo">×</button></form><figure><img src="${e(safeImage(g.image))}" alt="${e(g.caption)}"><figcaption><strong>${e(g.caption)}</strong><span>${e([g.place, g.date ? date(g.date, {day: 'numeric', month: 'long', year: 'numeric'}) : '', g.credit ? 'Photo: ' + g.credit : ''].filter(Boolean).join(' · '))}</span><span class="gallery-count">${at + 1} / ${items.length}</span></figcaption></figure>${items.length > 1 ? '<div class="gallery-steps"><button type="button" data-step="-1" aria-label="Previous photo">←</button><button type="button" data-step="1" aria-label="Next photo">→</button></div>' : ''}`;
      dialog.querySelectorAll('[data-step]').forEach(b => b.onclick = () => step(Number(b.dataset.step)));
    };
    const step = d => { at = (at + d + items.length) % items.length; show(); };
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    });
    dialog.addEventListener('close', () => dialog.remove());
    show();
    document.body.append(dialog);
    dialog.showModal();
  }

  window.TexturesGallery = {section, open, published};
})();
