/* Mixes page: every published song and mix, newest first, with a filter when there are both. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  let all = [], artists = new Map(), show = 'all';
  function draw() {
    // The newest mix or track with a cover leads the page, large; the list below carries the rest.
    const shown = all.filter(m => show === 'all' || (m.kind || 'mix') === show).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const lead = shown.find(m => m.artwork && m.audioUrl);
    $('feature').innerHTML = lead ? TexturesPlayer.feature(lead, artists) : '';
    const list = shown.filter(m => m !== lead);
    $('list').innerHTML = list.length ? TexturesPlayer.tiles(list, artists) : lead ? '' : '<p class="empty">Recordings of past shows will appear here.</p>';
    const kinds = new Set(all.map(m => m.kind || 'mix'));
    $('filters').innerHTML = kinds.size > 1 ? [['all', 'All'], ['mix', 'Mixes'], ['track', 'Tracks']].map(([k, l]) => `<button type="button" data-show="${k}" aria-pressed="${k === show}">${esc(l)}</button>`).join('') : '';
  }
  $('filters').addEventListener('click', e => { const b = e.target.closest('[data-show]'); if (b) { show = b.dataset.show; draw(); } });
  TexturesAPI.load().then(d => {
    all = d.mixes;
    artists = new Map(d.artists.map(a => [a.id, a]));
    draw();
    TexturesPlayer.bind($('list'), all, artists);
    TexturesPlayer.bind($('feature'), all, artists);
  }).catch(e => { $('list').innerHTML = `<li class="empty">Couldn’t load the mixes right now. ${esc(e.message)}</li>`; });
})();
