/* Artists page: everyone published, and each profile (artists.html?a=<id>) with their songs and mixes. */
(() => {
  const main = document.getElementById('main');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const img = v => { const s = String(v || ''); if (/^assets\/[\w./-]+$/i.test(s)) return s; try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const link = v => { try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const id = new URLSearchParams(location.search).get('a');
  const KIND = {article: 'Article', interview: 'Interview', review: 'Review', notes: 'Show notes', news: 'News'};
  TexturesAPI.load().then(d => {
    const byId = new Map(d.artists.map(a => [a.id, a]));
    const a = id && byId.get(id);
    if (!a) {
      main.innerHTML = `<h1 class="ptitle">Artists</h1>${d.artists.length ? `<div class="agrid">${d.artists.map(x => `<a class="acard" href="artists.html?a=${encodeURIComponent(x.id)}">
        <div class="apic">${img(x.photo) ? `<img src="${esc(img(x.photo))}" alt="" loading="lazy" decoding="async">` : ''}</div>
        <div class="anm"><h2>${esc(x.name)}</h2><p>${esc([x.role, x.location].filter(Boolean).join(' · '))}</p></div></a>`).join('')}</div>` : '<p class="empty">Artist profiles are on their way.</p>'}`;
      return;
    }
    document.title = `Textures · ${a.name}`;
    const theirs = d.mixes.filter(m => (m.artistIds || []).includes(a.id));
    const pieces = (d.posts || []).filter(p => (p.artistIds || []).includes(a.id));
    main.innerHTML = `<article class="profile">
        <div class="ppic">${img(a.photo) ? `<img src="${esc(img(a.photo))}" alt="${esc(a.name)}">` : ''}</div>
        <div class="pinfo"><a class="back" href="artists.html">← All artists</a>
          <h1>${esc(a.name)}</h1>
          <p class="meta">${esc([a.role, a.kind, a.location].filter(Boolean).join(' · '))}</p>
          ${a.bio ? `<p class="bio">${esc(a.bio)}</p>` : ''}
          ${link(a.website) ? `<a class="site" href="${esc(link(a.website))}" rel="noopener" target="_blank">Website ↗</a>` : ''}
        </div></article>
      ${theirs.length ? `<h2 class="subhead">Songs &amp; mixes</h2><ol class="mixlist" id="list">${TexturesPlayer.rows(theirs, byId)}</ol>` : ''}
      ${pieces.length ? `<h2 class="subhead">In the journal</h2><ul class="jlinks">${pieces.map(p => `<li><a href="journal.html?p=${encodeURIComponent(p.id)}"><span>${esc(KIND[p.kind] || 'Article')}</span>${esc(p.title)}</a></li>`).join('')}</ul>` : ''}`;
    if (theirs.length) TexturesPlayer.bind(document.getElementById('list'), theirs, byId);
  }).catch(e => { main.innerHTML = `<p class="empty">Couldn’t load right now. ${esc(e.message)}</p>`; });
})();
