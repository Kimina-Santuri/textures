/* Textures Journal: turns the plain-text format staff write in the editor into safe HTML. Used by the Journal page and
   by the editor's preview, so what staff see is what readers get.

   The format (a blank line between blocks):
     ## A heading                      ### A smaller heading
     > A pull quote (every line starting with >)
     - a list item (every line starting with - or *)
     ![Caption](https://…image.jpg)    an image on its own line, with an optional caption
     **bold**  *italic*  [link text](https://…)
     Q: A question                     (interviews: shown in bold)
   Everything else is a paragraph; a single line break stays a line break. All text is escaped first, so nothing a
   writer types can run as code; links and images must be https:// (or a page on this site). */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const KINDS = {article: 'Article', interview: 'Interview', review: 'Review', notes: 'Show notes', news: 'News'};
  // Safe addresses: https://, or a page/asset on this site (mixes.html, artists.html?a=…, assets/…).
  const href = raw => {
    const s = raw.replace(/&amp;/g, '&');
    if (/^https:\/\//i.test(s) || /^http:\/\//i.test(s)) { try { return esc(new URL(s).href); } catch { return ''; } }
    if (/^(?:[\w-]+\.html(?:[?#][\w=&%.-]*)?|assets\/[\w./-]+)$/i.test(s)) return esc(s);
    return '';
  };
  const imgSrc = raw => { const s = raw.replace(/&amp;/g, '&'); return /^https:\/\//i.test(s) || /^assets\/[\w./-]+$/i.test(s) ? href(raw) : ''; };

  // Inline: on already-escaped text.
  function inline(t) {
    return t
      .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (m, text, url) => { const h = href(url); return h ? `<a href="${h}"${/^https?:/i.test(h) ? ' target="_blank" rel="noopener"' : ''}>${text}</a>` : text; })
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
      .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  }

  function render(body) {
    const blocks = String(body || '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map(b => b.replace(/^\n+|\s+$/g, '')).filter(Boolean);
    return blocks.map(b => {
      const lines = b.split('\n');
      const one = lines.length === 1 ? esc(lines[0].trim()) : null;
      if (/^###\s+/.test(b) && one) return `<h3>${inline(one.replace(/^###\s+/, ''))}</h3>`;
      if (/^##\s+/.test(b) && one) return `<h2>${inline(one.replace(/^##\s+/, ''))}</h2>`;
      if (one) {
        const m = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(one);
        const bare = !m && /^https:\/\/\S+\.(?:jpe?g|png|webp|gif)(?:\?\S*)?$/i.test(one) ? one : '';
        const src = m ? imgSrc(m[2]) : bare ? imgSrc(bare) : '';
        if (src) return `<figure><img src="${src}" alt="${m ? m[1] : ''}" loading="lazy" decoding="async">${m && m[1] ? `<figcaption>${inline(m[1])}</figcaption>` : ''}</figure>`;
      }
      if (lines.every(l => /^>\s?/.test(l))) return `<blockquote><p>${lines.map(l => inline(esc(l.replace(/^>\s?/, '')))).join('<br>')}</p></blockquote>`;
      if (lines.every(l => /^[-*]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${inline(esc(l.replace(/^[-*]\s+/, '')))}</li>`).join('')}</ul>`;
      const html = lines.map(l => inline(esc(l))).join('<br>');
      return /^Q:\s/.test(b) ? `<p class="q">${html}</p>` : `<p>${html}</p>`;
    }).join('\n');
  }
  const words = body => (String(body || '').match(/[\p{L}\p{N}’']+/gu) || []).length;
  const minutes = body => Math.max(1, Math.round(words(body) / 220));

  window.TexturesJournal = {render, KINDS, minutes, esc};
})();
