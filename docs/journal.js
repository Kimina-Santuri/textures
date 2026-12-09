/* Journal page: every published piece, newest first (journal.html), and each piece on its own (journal.html?p=<id>)
   with its cover, the text, the mixes it plays out with, the artists it's about and three more pieces. */
(() => {
  const main = document.getElementById('main');
  const {render, KINDS, minutes, esc} = window.TexturesJournal;
  const img = v => { const s = String(v || ''); if (/^assets\/[\w./-]+$/i.test(s)) return s; try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const day = d => { const t = new Date(`${d}T12:00:00+03:00`); return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi'}); };
  const kind = p => KINDS[p.kind] || 'Article';
  const url = p => `journal.html?p=${encodeURIComponent(p.id)}`;
  const cover = (p, cls = '') => img(p.cover) ? `<img class="${cls}" src="${esc(img(p.cover))}" alt="" loading="lazy" decoding="async">` : `<div class="${cls} nocover" aria-hidden="true"><span>${esc(kind(p))}</span></div>`;
  const card = p => `<a class="jcard" href="${url(p)}"><div class="jpic">${cover(p)}</div>
      <p class="jmeta">${esc(kind(p))} · ${esc(day(p.date))}</p><h2>${esc(p.title)}</h2>${p.excerpt ? `<p class="jex">${esc(p.excerpt)}</p>` : ''}${p.author ? `<p class="jby">By ${esc(p.author)}</p>` : ''}</a>`;
  let show = 'all';

  function list(posts) {
    document.title = 'Textures · Journal';
    if (!posts.length) { main.innerHTML = '<h1 class="ptitle">Journal</h1><p class="empty">Interviews, stories and show notes from Textures are on their way.</p>'; return; }
    const kinds = [...new Set(posts.map(p => p.kind || 'article'))];
    const shown = posts.filter(p => show === 'all' || p.kind === show);
    const [lead, ...rest] = shown;
    main.innerHTML = `<h1 class="ptitle">Journal</h1>
      ${kinds.length > 1 ? `<div class="filters" id="filters">${[['all', 'All'], ...kinds.map(k => [k, KINDS[k] || k])].map(([k, l]) => `<button type="button" data-show="${esc(k)}" aria-pressed="${k === show}">${esc(l)}</button>`).join('')}</div>` : ''}
      ${lead ? `<a class="jlead" href="${url(lead)}"><div class="jpic">${cover(lead)}</div><div class="jtxt">
        <p class="jmeta">${esc(kind(lead))} · ${esc(day(lead.date))}</p><h2>${esc(lead.title)}</h2>${lead.excerpt ? `<p class="jex">${esc(lead.excerpt)}</p>` : ''}
        ${lead.author ? `<p class="jby">By ${esc(lead.author)} · ${minutes(lead.body)} min read</p>` : `<p class="jby">${minutes(lead.body)} min read</p>`}</div></a>` : ''}
      ${rest.length ? `<div class="jgrid">${rest.map(card).join('')}</div>` : ''}`;
    main.querySelector('#filters')?.addEventListener('click', e => { const b = e.target.closest('[data-show]'); if (b) { show = b.dataset.show; list(posts); } });
  }

  function piece(p, d) {
    document.title = `${p.title} · Textures Journal`;
    const artists = new Map(d.artists.map(a => [a.id, a]));
    const mixes = (p.mixIds || []).map(id => d.mixes.find(m => m.id === id)).filter(Boolean);
    const people = (p.artistIds || []).map(id => artists.get(id)).filter(Boolean);
    const more = d.posts.filter(x => x.id !== p.id).slice(0, 3);
    main.innerHTML = `<article class="jpiece">
        <header class="jhead"><a class="back" href="journal.html">← Journal</a>
          <p class="jmeta">${esc(kind(p))} · ${esc(day(p.date))}</p>
          <h1>${esc(p.title)}</h1>
          ${p.excerpt ? `<p class="jstand">${esc(p.excerpt)}</p>` : ''}
          <p class="jby">${p.author ? `By ${esc(p.author)} · ` : ''}${minutes(p.body)} min read <button type="button" class="jshare" id="share">Share</button></p>
        </header>
        ${img(p.cover) ? `<figure class="jcover"><img src="${esc(img(p.cover))}" alt="">${p.coverCredit ? `<figcaption>${esc(p.coverCredit)}</figcaption>` : ''}</figure>` : ''}
        <div class="jbody">${render(p.body)}</div>
        ${people.length ? `<p class="jpeople"><span>In this piece</span>${people.map(a => `<a href="artists.html?a=${encodeURIComponent(a.id)}">${esc(a.name)}</a>`).join('')}</p>` : ''}
      </article>
      ${mixes.length ? `<h2 class="subhead">Listen</h2><ol class="mixlist" id="list">${TexturesPlayer.rows(mixes, artists)}</ol>` : ''}
      ${more.length ? `<h2 class="subhead">More from the journal</h2><div class="jgrid">${more.map(card).join('')}</div>` : ''}`;
    if (mixes.length) TexturesPlayer.bind(document.getElementById('list'), mixes, artists);
    // Phones: the share sheet (WhatsApp etc.); elsewhere copy the link.
    document.getElementById('share').onclick = async e => {
      const link = location.href;
      try {
        if (navigator.share) await navigator.share({title: p.title, text: p.excerpt || 'Textures Journal', url: link});
        else { await navigator.clipboard.writeText(link); e.target.textContent = 'Link copied'; }
      } catch { /* closed the share sheet */ }
    };
    window.scrollTo(0, 0);
  }

  const id = new URLSearchParams(location.search).get('p');
  TexturesAPI.load().then(d => {
    d.posts = d.posts || [];
    const p = id && d.posts.find(x => x.id === id);
    if (id && !p) { main.innerHTML = '<h1 class="ptitle">Journal</h1><p class="empty">That piece isn’t here (it may have moved). <a href="journal.html">See the whole journal</a>.</p>'; return; }
    p ? piece(p, d) : list(d.posts);
  }).catch(e => { main.innerHTML = `<h1 class="ptitle">Journal</h1><p class="empty">Couldn’t load the journal right now. ${esc(e.message)}</p>`; });
})();
