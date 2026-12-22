/* Textures staff editor. Everyone signs in with their own email; an admin gives each person a role:
   editor (content), broadcaster (content + Go live) or admin (everything + roles). The database's row-level
   security enforces this too, so the page only hides what someone couldn't do anyway. */
(() => {
  const api = window.TexturesAPI;
  const $ = id => document.getElementById(id);
  const app = $('app');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  // Example images live with the public site; on textures.co.ke/admin they load from there (config assetBase).
  const assetBase = (api.config || {}).assetBase || '';
  const img = v => { const s = String(v || ''); if (/^assets\/(gallery\/|bg\/)?[\w.-]+$/i.test(s)) return assetBase + s; try { return new URL(s).protocol === 'https:' ? s : ''; } catch { return ''; } };
  const thumb = src => img(src) ? `<img class="mono-img thumb" src="${esc(img(src))}" alt="" loading="lazy">` : '<div class="mono-img thumb"></div>';
  let toastTimer;
  const toast = t => { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 4000); };
  const ROLES = {editor: 'Editor', broadcaster: 'Broadcaster', admin: 'Admin'};
  const artistText = r => (r.artistIds || []).map(id => (data?.artists || []).find(a => a.id === id)?.name).filter(Boolean).join(' x ') || r.artist || '';
  const audioSrc = v => { try { const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const player = v => audioSrc(v) ? `<audio class="prev" controls preload="none" src="${esc(audioSrc(v))}"></audio>` : '';

  // ---------------------------------------------------------------- fields per content type
  const F = (key, label, type = 'text', opts = {}) => ({key, label, type, ...opts});
  const KINDS = {
    shows: {label: 'Shows', one: 'show', title: r => r.title, sub: r => `${r.date || 'no date'} · ${r.start || ''}–${r.end || ''} · ${r.artist || ''}`, pic: r => r.poster,
      fields: [F('title', 'Title', 'text', {required: true}), F('artist', 'Artist / host'), F('date', 'Date', 'date', {required: true}), F('start', 'Starts', 'time'), F('end', 'Ends', 'time'),
        F('tags', 'Tags (separate with /)'), F('description', 'Description', 'textarea', {wide: true}), F('poster', 'Poster', 'image', {wide: true}),
        F('published', 'Published (visible on the site)', 'check'), F('featured', 'Featured (the big show at the top)', 'check')],
      blank: () => ({date: '', start: '19:00', end: '22:00', published: false, featured: false})},
    mixes: {label: 'Mixes & tracks', one: 'mix or track', title: r => r.title, sub: r => `${r.kind === 'track' ? 'Track' : 'Mix'} · ${r.date || ''} · ${artistText(r)}${r.audioUrl ? '' : ' · no audio yet'}`, pic: r => r.artwork,
      fields: [F('kind', 'Type', 'select', {options: [['mix', 'Mix (show recording, DJ mix)'], ['track', 'Track (a song)']]}), F('title', 'Title', 'text', {required: true}),
        F('artistIds', 'Artist profiles (it shows on their page)', 'artists', {wide: true}), F('artist', 'Artist text (shown on the site; filled in from the profiles if empty)', 'text', {wide: true}),
        F('date', 'Date', 'date'), F('duration', 'Length (filled in when you upload)'), F('tags', 'Tags (separate with /)'),
        F('audioUrl', 'Audio', 'audio', {wide: true}), F('artwork', 'Cover image (square works best; shows on the Mixes page, the player and phone lock screens)', 'image', {wide: true}), F('description', 'Notes (tracklist, credits)', 'textarea', {wide: true}), F('published', 'Published (visible on the Mixes page)', 'check')],
      blank: () => ({kind: 'mix', artistIds: [], published: false, date: new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'})})},
    artists: {label: 'Artists', one: 'artist', title: r => r.name, sub: r => [r.role, r.location].filter(Boolean).join(' · '), pic: r => r.photo,
      fields: [F('name', 'Name', 'text', {required: true}), F('role', 'Role (e.g. DJ / Producer)'), F('kind', 'Type (Resident, Guest…)'), F('location', 'Location'), F('tags', 'Tags (separate with /)'),
        F('website', 'Website', 'url'), F('bio', 'Bio', 'textarea', {wide: true}), F('photo', 'Photo', 'image', {wide: true}), F('published', 'Published', 'check')],
      blank: () => ({published: false})},
    posts: {label: 'Journal', one: 'journal piece', title: r => r.title, sub: r => `${(window.TexturesJournal?.KINDS || {})[r.kind] || 'Article'} · ${r.date || ''}${r.author ? ` · ${r.author}` : ''}`, pic: r => r.cover,
      fields: [F('kind', 'Type', 'select', {options: [['article', 'Article'], ['interview', 'Interview'], ['review', 'Review'], ['notes', 'Show notes'], ['news', 'News']]}), F('title', 'Headline', 'text', {required: true}),
        F('author', 'Written by'), F('date', 'Date', 'date'),
        F('excerpt', 'Standfirst (one or two lines under the headline, also shown in the list)', 'short', {wide: true}),
        F('cover', 'Cover image (wide pictures work best)', 'image', {wide: true}), F('coverCredit', 'Cover credit (e.g. Photo: Wanjiru K.)', 'text', {wide: true}),
        F('body', 'The piece', 'writing', {wide: true}),
        F('mixIds', 'Mixes or tracks to listen to (shown at the end)', 'mixes', {wide: true}), F('artistIds', 'Artists in this piece (linked, and it shows on their page)', 'artists', {wide: true}),
        F('published', 'Published (visible in the Journal)', 'check')],
      blank: () => ({kind: 'article', mixIds: [], artistIds: [], published: false, author: me?.display_name || '', date: new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'})})},
    gallery: {label: 'Gallery', one: 'photo', title: r => r.caption || `Photo ${(r.image || '').split('/').pop()}`, sub: r => [r.place, r.date].filter(Boolean).join(' · '), pic: r => r.thumb || r.image,
      fields: [F('caption', 'Caption (optional)'), F('place', 'Place (optional)'), F('date', 'Date', 'date'), F('credit', 'Photo credit'), F('image', 'Photo', 'image', {wide: true, required: true}), F('published', 'Published', 'check')],
      blank: () => ({published: false})},
  };

  // Go live tab: how to broadcast with BUTT instead (backup, or a DJ who prefers it). The source password is never
  // written here (this file is public): an admin gives it out.
  const BUTT_HELP = `<details class="butt"><summary>Broadcast with BUTT instead (backup, or from a DJ's own laptop)</summary>
    <p>BUTT is a free app for Mac, Windows and Linux that sends a mixer or sound card straight to the radio server. Use it if Go live won't work on a computer, or as a backup. Get it from <a href="https://danielnoethen.de/butt/" target="_blank" rel="noopener">danielnoethen.de/butt</a>.</p>
    <h4>1. Add the server (once)</h4>
    <p>Open BUTT → <b>Settings</b> → <b>Main</b> → under Server press <b>ADD</b>, fill in these settings and press <b>ADD</b> again:</p>
    <table><tbody>
      <tr><th>Name</th><td>Textures</td></tr>
      <tr><th>Type</th><td>Icecast</td></tr>
      <tr><th>Address</th><td><code>stream.textures.co.ke</code></td></tr>
      <tr><th>Port</th><td><code>8000</code></td></tr>
      <tr><th>Password</th><td>the source password: ask a Textures admin (never share it in public)</td></tr>
      <tr><th>Icecast mountpoint</th><td><code>live</code></td></tr>
      <tr><th>Icecast user</th><td><code>source</code></td></tr>
      <tr><th>TLS</th><td>off</td></tr>
    </tbody></table>
    <h4>2. Sound settings (once)</h4>
    <p><b>Settings</b> → <b>Audio</b>: choose the mixer or sound card under <b>Audio device</b>, then <b>Codec</b> MP3, <b>Bitrate</b> 128k, <b>Channels</b> stereo, <b>Samplerate</b> 44100 Hz. Keep exactly these, so listeners move between the show and the off-air music without a break.</p>
    <h4>3. The show name</h4>
    <p><b>Settings</b> → <b>Stream</b> → type the show and DJ in <b>Song name</b> (for example “Tuesday Textures · DJ name”) and press <b>Update song name</b>. That is what players and the site show.</p>
    <h4>4. Go on air</h4>
    <ul>
      <li>Press <b>▶</b> (play) in BUTT. After a few seconds the site says live. Press <b>■</b> to end.</li>
      <li>Watch BUTT's meter: keep it out of the red. Go live's safety limiter doesn't work for BUTT.</li>
      <li>If the internet drops, BUTT reconnects by itself; listeners hear the off-air music in between.</li>
      <li><b>The server doesn't record BUTT shows.</b> To keep a recording, turn on <b>Settings</b> → <b>Record</b> in BUTT (MP3), then upload the file in Mixes &amp; tracks after the show.</li>
      <li>Only one show at a time: if someone is live with Go live, BUTT can't connect until they end, and the other way round.</li>
      <li>Check the upload speed first (fast.com): 128k needs about 0.3 Mbps of steady upload.</li>
    </ul>
  </details>`;

  // ---------------------------------------------------------------- state
  let me = null;
  let data = null;
  let tab = 'overview';
  let editing = null;   // {kind, record}

  async function start() {
    if (!api.session()) return authView();
    try { me = await api.me(); } catch { me = null; }
    if (!me) { await api.signOut(); return authView('Your session ended. Please sign in again.'); }
    $('who').innerHTML = `<span>${esc(me.display_name || me.email)}${me.role ? ` · ${esc(ROLES[me.role])}` : ''}</span><button class="btn small" id="signout">Sign out</button>`;
    $('signout').onclick = async () => { await api.signOut(); me = null; $('who').innerHTML = ''; authView(); };
    if (!me.role) {
      app.innerHTML = `<div class="auth"><h1>Almost there</h1><p>You’re signed in as <b>${esc(me.email)}</b>, but you don’t have access yet.</p>
        <div class="msg">Ask a Textures admin to give you a role (editor, broadcaster or admin) in Staff. Then reload this page.</div></div>`;
      return;
    }
    await reload();
  }
  async function reload() {
    try { data = await api.load({drafts: true}); } catch (e) { app.innerHTML = `<p class="empty">Couldn’t load content: ${esc(e.message)}</p>`; return; }
    draw();
  }

  // ---------------------------------------------------------------- sign in / sign up
  function authView(note = '', signup = false) {
    app.innerHTML = `<div class="auth">
      <h1>${signup ? 'Create account' : 'Staff sign in'}</h1>
      <p>${signup ? 'Use your own email. An admin then gives you access.' : 'Sign in with the email you registered.'}</p>
      ${note ? `<div class="msg">${esc(note)}</div>` : ''}
      <form id="authform">
        ${signup ? '<label class="field">Your name<input name="name" autocomplete="name" required maxlength="80"></label>' : ''}
        <label class="field">Email<input name="email" type="email" autocomplete="email" required></label>
        <label class="field">Password<input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="${signup ? 8 : 1}"></label>
        <button class="btn primary" type="submit">${signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <p style="margin-top:18px"><button class="switch" id="switch">${signup ? 'Already have an account? Sign in' : 'New to Textures? Create an account'}</button></p></div>`;
    $('switch').onclick = () => authView('', !signup);
    $('authform').onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const btn = e.target.querySelector('button'); btn.disabled = true;
      try {
        if (signup) {
          const r = await api.signUp(f.get('email').trim(), f.get('password'), f.get('name').trim());
          if (r.confirm) return authView('Account created. Check your email for a confirmation link, then sign in here.');
        } else {
          await api.signIn(f.get('email').trim(), f.get('password'));
        }
        start();
      } catch (err) { btn.disabled = false; authView(err.message, signup); }
    };
  }

  // ---------------------------------------------------------------- main editor
  function tabsFor() {
    const t = [['overview', 'Overview'], ...Object.entries(KINDS).map(([k, v]) => [k, v.label]), ['station', 'Station']];
    if (['broadcaster', 'admin'].includes(me.role)) t.push(['golive', 'Go live']);
    t.push(['recordings', 'Recordings']);
    t.push(['history', 'History']);
    if (me.role === 'admin') t.push(['staff', 'Staff']);
    return t;
  }
  function draw() {
    app.innerHTML = `<nav class="tabs" role="tablist">${tabsFor().map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</nav><div class="pane" id="pane"></div>`;
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; editing = null; draw(); });
    const pane = $('pane');
    if (KINDS[tab]) return listView(pane, tab);
    if (tab === 'overview') return overviewView(pane);
    if (tab === 'station') return stationView(pane);
    if (tab === 'golive') {
      pane.innerHTML = `<div id="posterbox"></div><div id="golive"></div>${BUTT_HELP}`;
      posterBox($('posterbox'));
      return TexturesGoLive.mount($('golive'));
    }
    if (tab === 'recordings') return recordingsView(pane);
    if (tab === 'history') return historyView(pane);
    if (tab === 'staff') return staffView(pane);
  }

  function listView(pane, kind) {
    const K = KINDS[kind];
    const list = data[kind] || [];
    pane.innerHTML = `<div class="pane-head"><h2>${K.label}</h2><button class="btn primary" id="add">Add ${K.one}</button></div>
      <div id="editor"></div>
      ${list.length ? `<ul class="rows">${list.map(r => `<li>${thumb(K.pic(r))}<div><b>${esc(K.title(r) || 'Untitled')}${r.published ? '' : '<span class="badge draft">Draft</span>'}${r.featured ? '<span class="badge">Featured</span>' : ''}</b><small>${esc(K.sub(r))}</small></div>
        <div class="acts"><button class="btn small" data-edit="${esc(r.id)}">Edit</button><button class="btn small" data-del="${esc(r.id)}">Delete</button></div></li>`).join('')}</ul>` : `<p class="empty">No ${K.label.toLowerCase()} yet.</p>`}`;
    $('add').onclick = () => { editing = {kind, record: {...K.blank()}}; editorForm(kind); };
    pane.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { editing = {kind, record: {...list.find(r => r.id === b.dataset.edit)}}; editorForm(kind); });
    pane.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const r = list.find(x => x.id === b.dataset.del);
      if (!confirm(`Delete “${K.title(r) || 'this item'}”? This can’t be undone.`)) return;
      try { await api.remove(kind, r.id); toast('Deleted.'); await reload(); } catch (e) { toast(e.message); }
    });
    if (editing?.kind === kind) editorForm(kind);
  }

  function editorForm(kind) {
    const K = KINDS[kind];
    const r = editing.record;
    const box = $('editor');
    const input = f => {
      const v = r[f.key];
      if (f.type === 'check') return `<label class="check ${f.wide ? 'wide' : ''}"><input type="checkbox" name="${f.key}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
      if (f.type === 'select') return `<label class="field ${f.wide ? 'wide' : ''}">${esc(f.label)}<select name="${f.key}">${f.options.map(([val, l]) => `<option value="${esc(val)}" ${(v || f.options[0][0]) === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
      if (f.type === 'artists') {
        const people = data.artists || [];
        return `<fieldset class="field wide picks"><legend>${esc(f.label)}</legend>${people.length ? people.map(a => `<label class="pick"><input type="checkbox" name="${f.key}" value="${esc(a.id)}" ${(v || []).includes(a.id) ? 'checked' : ''}> ${esc(a.name)}${a.published ? '' : ' <small>(draft)</small>'}</label>`).join('') : '<small>No artist profiles yet: add them in Artists.</small>'}</fieldset>`;
      }
      if (f.type === 'audio') return `<div class="field wide">${esc(f.label)}<div class="audiofield"><div class="aprev">${player(v)}</div><input name="${f.key}" type="url" value="${esc(v)}" placeholder="Upload a file, or paste an https:// audio address" maxlength="600">
          <div class="upl"><label class="btn small" style="display:inline-flex;align-items:center">Upload audio<input type="file" accept="audio/*,.mp3,.wav,.aif,.aiff,.flac,.m4a,.ogg" data-audio="${f.key}" hidden></label><button class="btn small" type="button" data-mono="${f.key}" title="Mix left and right into one channel. Also halves the data listeners use.">Make mono</button><small style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--grey)">MP3, WAV, AIFF, FLAC, M4A or OGG, up to 800 MB. WAV and others become MP3.</small></div>
          <div class="bar" hidden><i></i></div></div></div>`;
      if (f.type === 'mixes') {
        const all = data.mixes || [];
        return `<fieldset class="field wide picks"><legend>${esc(f.label)}</legend>${all.length ? all.map(m => `<label class="pick"><input type="checkbox" name="${f.key}" value="${esc(m.id)}" ${(v || []).includes(m.id) ? 'checked' : ''}> ${esc(m.title)}${m.published ? '' : ' <small>(draft)</small>'}</label>`).join('') : '<small>No mixes yet.</small>'}</fieldset>`;
      }
      if (f.type === 'short') return `<label class="field wide">${esc(f.label)}<textarea name="${f.key}" maxlength="600" rows="2" style="min-height:64px">${esc(v)}</textarea></label>`;
      if (f.type === 'writing') return `<div class="field wide writing">${esc(f.label)}
          <div class="wtools" role="toolbar" aria-label="Formatting">
            <button class="btn small" type="button" data-w="h2" title="Heading">Heading</button><button class="btn small" type="button" data-w="b" title="Bold"><b>B</b></button><button class="btn small" type="button" data-w="i" title="Italic"><i>I</i></button>
            <button class="btn small" type="button" data-w="quote" title="Pull quote">Quote</button><button class="btn small" type="button" data-w="list" title="List">List</button><button class="btn small" type="button" data-w="link" title="Link">Link</button><button class="btn small" type="button" data-w="q" title="Interview question">Q:</button>
            <label class="btn small" style="display:inline-flex;align-items:center">Add image<input type="file" accept="image/jpeg,image/png,image/webp" data-wimg hidden></label>
            <button class="btn small" type="button" data-w="preview" aria-pressed="false">Preview</button></div>
          <textarea name="${f.key}" maxlength="100000" rows="18" style="min-height:360px;font:17px/1.6 Georgia,serif">${esc(v)}</textarea>
          <div class="wprev jbody" hidden></div>
          <small class="whelp">A blank line starts a new paragraph. <code>## Heading</code> · <code>&gt; quote</code> · <code>- list</code> · <code>**bold**</code> · <code>*italic*</code> · <code>[text](https://…)</code> · <code>Q: question</code> · images go on their own line.</small></div>`;
      if (f.type === 'textarea') return `<label class="field wide">${esc(f.label)}<textarea name="${f.key}" maxlength="4000">${esc(v)}</textarea></label>`;
      if (f.type === 'image') return `<div class="field wide">${esc(f.label)}<div class="imgfield">${thumb(v)}<div><input name="${f.key}" value="${esc(v)}" placeholder="Upload, or paste an https:// image address" ${f.required ? 'required' : ''}>
          <div class="upl" style="margin-top:6px"><label class="btn small" style="display:inline-flex;align-items:center">Upload image<input type="file" accept="image/jpeg,image/png,image/webp" data-upload="${f.key}" hidden></label><small style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--grey)">JPEG, PNG or WebP. Big photos are made smaller automatically.</small></div></div></div></div>`;
      return `<label class="field ${f.wide ? 'wide' : ''}">${esc(f.label)}<input name="${f.key}" type="${f.type}" value="${esc(v)}" ${f.required ? 'required' : ''} maxlength="${f.type === 'url' ? 600 : 200}"></label>`;
    };
    box.innerHTML = `<form class="edit" id="editform"><h3 class="wide" style="margin:0 0 12px;font:700 16px var(--head);text-transform:uppercase">${r.id ? 'Edit' : 'New'} ${K.one}</h3>
      ${K.fields.map(input).join('')}
      <div class="acts"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" id="cancel">Cancel</button></div></form>`;
    box.scrollIntoView({behavior: 'smooth', block: 'start'});
    $('cancel').onclick = () => { editing = null; box.innerHTML = ''; };
    if (kind === 'artists' && r.id && data.artists.some(a => a.id === r.id)) worksPanel(box, r);
    box.querySelectorAll('[data-upload]').forEach(el => el.onchange = async () => {
      const file = el.files[0]; if (!file) return;
      const field = box.querySelector(`input[name="${el.dataset.upload}"]`);
      toast('Uploading…');
      try { field.value = await api.uploadImage(file); field.closest('.imgfield').querySelector('.thumb').outerHTML = thumb(field.value); toast('Uploaded. Remember to save.'); }
      catch (e) { toast(e.message); }
    });
    box.querySelectorAll('[data-audio]').forEach(el => el.onchange = async () => {
      const file = el.files[0]; if (!file) return;
      const wrap = el.closest('.audiofield'), field = wrap.querySelector('input[type=url]'), bar = wrap.querySelector('.bar');
      const save = box.querySelector('[type=submit]');
      bar.hidden = false; save.disabled = true;
      toast(`Uploading ${file.name}…`);
      try {
        const up = await api.uploadAudio(file, p => { bar.firstElementChild.style.width = `${Math.round(p * 100)}%`; if (p >= 1) toast('Uploaded. Converting and storing…'); });
        field.value = up.url;
        wrap.querySelector('.aprev').innerHTML = player(up.url);
        const len = box.querySelector('input[name="duration"]'); if (len && up.duration) len.value = up.duration;
        const title = box.querySelector('input[name="title"]'); if (title && !title.value) title.value = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
        toast('Audio ready. Listen to check it, then Save.');
      } catch (err) { toast(err.message); }
      bar.hidden = true; save.disabled = false;
    });
    // The Journal's writing box: formatting buttons wrap the selection, Add image uploads and puts it on its own line,
    // Preview shows it exactly as the Journal will (same renderer).
    box.querySelectorAll('.writing').forEach(w => {
      const ta = w.querySelector('textarea'), prev = w.querySelector('.wprev');
      const wrap = (before, after = before, empty = 'text') => {
        const a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b) || empty;
        ta.setRangeText(before + sel + after, a, b, 'end'); ta.focus();
      };
      const block = text => { const a = ta.selectionStart, b = ta.selectionEnd; const pre = ta.value.slice(0, a).replace(/\s*$/, ''); ta.setRangeText(`${pre ? '\n\n' : ''}${text}\n\n`, pre.length, b, 'end'); ta.focus(); };
      const lines = (prefix, empty) => { const a = ta.selectionStart, b = ta.selectionEnd; const sel = ta.value.slice(a, b) || empty; block(sel.split('\n').map(l => prefix + l.replace(/^(>|-|##)\s?/, '')).join('\n')); };
      w.querySelector('.wtools').addEventListener('click', e => {
        const k = e.target.closest('[data-w]')?.dataset.w; if (!k) return;
        if (k === 'b') wrap('**');
        else if (k === 'i') wrap('*');
        else if (k === 'h2') lines('## ', 'Heading');
        else if (k === 'quote') lines('> ', 'A line worth repeating');
        else if (k === 'list') lines('- ', 'First thing');
        else if (k === 'q') lines('Q: ', 'Your question?');
        else if (k === 'link') { const u = prompt('Link address (https://…, or a Textures page like mixes.html)'); if (u) wrap('[', `](${u.trim()})`, 'link text'); }
        else if (k === 'preview') {
          const on = prev.hidden;
          if (on) prev.innerHTML = window.TexturesJournal ? TexturesJournal.render(ta.value) || '<p><i>Nothing written yet.</i></p>' : '';
          prev.hidden = !on; ta.hidden = on;
          e.target.setAttribute('aria-pressed', String(on)); e.target.textContent = on ? 'Edit' : 'Preview';
        }
      });
      w.querySelector('[data-wimg]').onchange = async ev => {
        const file = ev.target.files[0]; if (!file) return;
        toast('Uploading image…');
        try { const u = await api.uploadImage(file); const cap = prompt('Caption (optional)') || ''; block(`![${cap.replace(/[\[\]]/g, '')}](${u})`); toast('Image added. Remember to save.'); }
        catch (err) { toast(err.message); }
        ev.target.value = '';
      };
    });
    // Make mono: the radio server makes a mono copy; the form gets the new address and nothing changes until Save.
    box.querySelectorAll('[data-mono]').forEach(b => b.onclick = async () => {
      const wrap = b.closest('.audiofield'), field = wrap.querySelector('input[type=url]'), bar = wrap.querySelector('.bar');
      const save = box.querySelector('[type=submit]');
      if (!field.value) return toast('Upload the audio first.');
      if (!confirm('Make a mono copy of this audio? Long mixes take a few minutes. The stereo file stays in storage, and the site keeps playing it until you save.')) return;
      b.disabled = true; save.disabled = true; bar.hidden = false; bar.firstElementChild.style.width = '0%';
      toast('Making a mono copy…');
      try {
        const job = await api.mono(field.value);
        let st;
        do { await new Promise(r => setTimeout(r, 2000)); st = await api.stitchStatus(job); bar.firstElementChild.style.width = `${Math.round((st.progress || 0) * 100)}%`; } while (st.state === 'working');
        if (st.state !== 'done') throw new Error(st.error || 'The mono copy didn’t work.');
        field.value = st.url;
        wrap.querySelector('.aprev').innerHTML = player(st.url);
        const len = box.querySelector('input[name="duration"]'); if (len && st.duration) len.value = st.duration;
        toast(st.side === 'left' || st.side === 'right' ? `Only the ${st.side} side had sound, so the mono copy uses it at full level. Listen, then Save.` : 'Mono copy ready. Listen to check it, then Save.');
      } catch (err) { toast(err.message); }
      b.disabled = false; save.disabled = false; bar.hidden = true;
    });
    $('editform').onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const rec = {...r};
      for (const fd of K.fields) rec[fd.key] = fd.type === 'check' ? f.get(fd.key) === 'on' : ['artists', 'mixes'].includes(fd.type) ? f.getAll(fd.key).map(String) : String(f.get(fd.key) ?? '').trim();
      if (kind === 'posts' && rec.published && !rec.body) return toast('Write the piece before publishing it.');
      if (kind === 'mixes' && !rec.artist) rec.artist = artistText(rec);
      if (kind === 'mixes' && rec.audioUrl && !audioSrc(rec.audioUrl)) return toast('The audio address must start with https://');
      if (kind === 'gallery') rec.thumb = rec.thumb && r.image === rec.image ? rec.thumb : rec.image;
      if (kind === 'shows' && rec.end && rec.start && rec.end <= rec.start) return toast('The show must end after it starts.');
      if (!rec.id) rec.id = crypto.randomUUID();
      const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      try {
        // Only one featured show at a time (the database insists): unfeature the others first.
        if (kind === 'shows' && rec.featured) for (const other of data.shows.filter(s => s.featured && s.id !== rec.id)) await api.save('shows', {...other, featured: false});
        await api.save(kind, rec);
        const back = editing?.back;
        editing = null; toast('Saved.');
        if (back) { tab = 'artists'; data = await api.load({drafts: true}); editing = {kind: 'artists', record: {...data.artists.find(a => a.id === back)}}; return draw(); }
        await reload();
      } catch (err) { btn.disabled = false; toast(kind === 'posts' && /posts|schema cache|does not exist/i.test(err.message) ? 'The Journal needs its database table first: run migration 007 in Supabase.' : err.message); }
    };
  }

  // An artist's songs and mixes: link ones already in Mixes & tracks, unlink, or add a new one (upload) for them.
  function worksPanel(box, artist) {
    const theirs = (data.mixes || []).filter(m => (m.artistIds || []).includes(artist.id));
    const others = (data.mixes || []).filter(m => !(m.artistIds || []).includes(artist.id));
    const panel = document.createElement('section');
    panel.className = 'works';
    panel.innerHTML = `<h3>Songs &amp; mixes on ${esc(artist.name)}’s page</h3>
      ${theirs.length ? `<ul class="rows">${theirs.map(m => `<li>${thumb(m.artwork)}<div><b>${esc(m.title)}${m.published ? '' : '<span class="badge draft">Draft</span>'}</b><small>${m.kind === 'track' ? 'Track' : 'Mix'} · ${esc(m.date || '')} · ${esc(m.duration || '')}</small>${player(m.audioUrl)}</div>
        <div class="acts"><button class="btn small" type="button" data-unlink="${esc(m.id)}">Remove from page</button></div></li>`).join('')}</ul>` : '<p class="empty" style="padding:6px 0 12px">Nothing linked yet.</p>'}
      <div class="workadd">
        <button class="btn primary" type="button" data-new="track">Upload a new track</button>
        <button class="btn" type="button" data-new="mix">Upload a new mix</button>
        ${others.length ? `<label class="field" style="margin:0"><span class="sr">Existing mix or track</span><select id="linkpick"><option value="">Add an existing mix or track…</option>${others.map(m => `<option value="${esc(m.id)}">${esc(m.title)} · ${m.kind === 'track' ? 'Track' : 'Mix'} · ${esc(m.date || '')}</option>`).join('')}</select></label><button class="btn" type="button" id="linkbtn">Add</button>` : ''}
      </div>`;
    box.append(panel);
    const relink = async (m, ids) => { try { await api.save('mixes', {...m, artistIds: ids, artist: m.artist || ''}); data = await api.load({drafts: true}); toast('Updated.'); box.querySelector('.works')?.remove(); worksPanel(box, artist); } catch (e) { toast(e.message); } };
    panel.querySelectorAll('[data-unlink]').forEach(b => b.onclick = () => { const m = theirs.find(x => x.id === b.dataset.unlink); relink(m, m.artistIds.filter(x => x !== artist.id)); });
    if ($('linkbtn')) $('linkbtn').onclick = () => { const m = others.find(x => x.id === $('linkpick').value); if (!m) return toast('Choose a mix or track first.'); relink(m, [...(m.artistIds || []), artist.id]); };
    panel.querySelectorAll('[data-new]').forEach(b => b.onclick = () => {
      tab = 'mixes';
      editing = {kind: 'mixes', back: artist.id, record: {...KINDS.mixes.blank(), kind: b.dataset.new, artistIds: [artist.id], artist: artist.name}};
      draw();
    });
  }

  // Poster for a livestream: kept as that day's show (id live-YYYY-MM-DD, published). The home page and the live page
  // show the next one (today's, or the soonest coming up) beside the Listen live button, so it can go up days early.
  // One per date; replace or remove it any time, even mid-show.
  let posterDate = '';
  function posterBox(box) {
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    const nextTuesday = () => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + ((9 - d.getUTCDay()) % 7)); return d.toISOString().slice(0, 10); };
    if (!posterDate || posterDate < today) posterDate = api.livePoster(data.shows)?.date || nextTuesday();
    const date = posterDate;
    const id = `live-${date}`;
    const current = (data.shows || []).find(sh => sh.id === id);
    const poster = current?.poster || '';
    const upcoming = (data.shows || []).filter(sh => /^live-/.test(sh.id) && sh.date >= today && img(sh.poster)).sort((a, b) => (a.date < b.date ? -1 : 1));
    const nice = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
    const shown = api.livePoster(data.shows);
    box.innerHTML = `<form class="edit" id="posterform"><h3 class="wide" style="margin:0 0 6px;font:700 16px var(--head);text-transform:uppercase">Livestream poster</h3>
      <p class="wide" style="margin:0 0 12px;color:var(--grey);font-size:14px">Optional. Shown on the home page and the live page next to the Listen live button, from when you save it until the end of the livestream’s day, so you can put it up a few days early.${shown ? ` Showing now: ${esc(nice(shown.date))}.` : ' Nothing showing now.'}</p>
      <div class="field"><label for="posterdate">Livestream date</label><input type="date" id="posterdate" value="${esc(date)}" min="${esc(today)}"></div>
      ${upcoming.length ? `<div class="field"><label>Saved posters</label><div>${upcoming.map(sh => `<button class="btn small" type="button" data-pdate="${esc(sh.date)}"${sh.date === date ? ' aria-pressed="true" style="font-weight:700"' : ''}>${esc(nice(sh.date))}</button>`).join(' ')}</div></div>` : ''}
      <div class="field wide"><div class="imgfield">${thumb(poster)}<div><input name="poster" value="${esc(poster)}" placeholder="Upload, or paste an https:// image address">
        <div class="upl" style="margin-top:6px"><label class="btn small" style="display:inline-flex;align-items:center">Upload poster<input type="file" accept="image/jpeg,image/png,image/webp" id="posterfile" hidden></label>
        <small style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--grey)">JPEG, PNG or WebP. Big photos are made smaller automatically.</small></div></div></div></div>
      <div class="acts"><button class="btn primary" type="submit">Save poster</button>${poster ? '<button class="btn" type="button" id="posterremove">Remove poster</button>' : ''}</div></form>`;
    const field = box.querySelector('input[name="poster"]');
    $('posterdate').onchange = () => { const v = $('posterdate').value; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today) { posterDate = v; posterBox(box); } else toast('Pick today or a later date.'); };
    box.querySelectorAll('[data-pdate]').forEach(b => { b.onclick = () => { posterDate = b.dataset.pdate; posterBox(box); }; });
    $('posterfile').onchange = async () => {
      const file = $('posterfile').files[0]; if (!file) return;
      toast('Uploading…');
      try { field.value = await api.uploadImage(file); box.querySelector('.thumb').outerHTML = thumb(field.value); toast('Uploaded. Press Save poster.'); } catch (e) { toast(e.message); }
    };
    const save = async url => {
      const rec = {...(current || {}), id, title: current?.title || 'Livestream', artist: current?.artist || '', date, start: '00:00', end: '23:59', poster: url, published: true, featured: false};
      await api.save('shows', rec);
      data = await api.load({drafts: true});
    };
    $('posterform').onsubmit = async e => {
      e.preventDefault();
      if (!img(field.value.trim())) return toast('Upload a poster first, or paste an https:// image address.');
      try {
        await save(field.value.trim());
        const next = api.livePoster(data.shows);
        toast(next?.date === date ? 'Poster saved. It’s on the home page and the live page now.' : `Poster saved. It shows once the ${nice(next.date)} one is over.`);
        posterBox(box);
      } catch (err) { toast(err.message); }
    };
    if ($('posterremove')) $('posterremove').onclick = async () => {
      try { await api.remove('shows', id); data = await api.load({drafts: true}); toast('Poster removed.'); posterBox(box); } catch (err) { toast(err.message); }
    };
  }

  function stationView(pane) {
    const s = data.station || {};
    pane.innerHTML = `<div class="pane-head"><h2>Station</h2></div><form class="edit" id="stform">
      <label class="field wide">Tagline<input name="tagline" value="${esc(s.tagline)}" maxlength="200"></label>
      <label class="field wide">Broadcast hours<input name="hours" value="${esc(s.hours)}" maxlength="200" placeholder="Every Tuesday · 19:00–22:00 EAT"></label>
      <label class="field wide">About the collective<textarea name="intro" maxlength="4000">${esc(s.intro)}</textarea></label>
      <div class="acts"><button class="btn primary" type="submit">Save</button></div></form>`;
    $('stform').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target);
      try { await api.saveStation({tagline: f.get('tagline').trim(), hours: f.get('hours').trim(), intro: f.get('intro').trim()}); toast('Saved.'); await reload(); } catch (err) { toast(err.message); }
    };    offAirBox(pane);
  }

  // Off-air music: a rotation of tracks listeners hear when nobody is live (and while a DJ reconnects), shuffled or
  // in order, each credited on the site and in listeners' players as it plays. Changes reach the stream in seconds.
  async function offAirBox(pane) {
    const box = document.createElement('section');
    box.className = 'offair';
    pane.append(box);
    let sb = {shuffle: true, tracks: [], now: null};
    try { sb = await api.standby(); } catch { box.innerHTML = '<p class="empty">The radio server can’t be reached right now.</p>'; return; }
    const songs = (data.mixes || []).filter(m => audioSrc(m.audioUrl));
    const mins = sec => sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : '';
    const total = sb.tracks.reduce((a, t) => a + (t.seconds || 0), 0);
    box.innerHTML = `<h3>Off-air music</h3>
      <p style="margin:0 0 12px;color:var(--grey);font-size:14px">Plays when nobody is live and while a DJ reconnects. Each track’s credit shows on the site and in listeners’ players as it plays${sb.now ? `. <b style="color:var(--ink)">Playing now: ${esc(sb.now.title)}${sb.now.artist ? ` · ${esc(sb.now.artist)}` : ''}</b>` : ''}.</p>
      <label class="check"><input type="checkbox" id="offshuffle" ${sb.shuffle ? 'checked' : ''}> Shuffle (a new order every round)</label>
      ${sb.tracks.length ? `<ol class="offlist" id="offlist">${sb.tracks.map(t => `<li data-id="${esc(t.id)}">
          <div class="offmain"><div class="offgrid">
            <label class="field">Title<input data-k="title" value="${esc(t.title)}" maxlength="200"></label>
            <label class="field">Artist<input data-k="artist" value="${esc(t.artist)}" maxlength="200"></label>
            <label class="field">Album<input data-k="album" value="${esc(t.album || '')}" maxlength="200"></label>
            <label class="field">Link<input data-k="link" type="url" value="${esc(t.link || '')}" maxlength="600" placeholder="https://"></label></div>
            <div class="offrow">${player(t.url)}<small>${mins(t.seconds)}</small></div></div>
          <div class="acts"><button class="btn small" type="button" data-up aria-label="Move up">↑</button><button class="btn small" type="button" data-down aria-label="Move down">↓</button><button class="btn small" type="button" data-remove>Remove</button></div></li>`).join('')}</ol>
        <p style="margin:6px 0 12px;color:var(--grey);font-size:14px">${sb.tracks.length} track${sb.tracks.length === 1 ? '' : 's'}, ${Math.round(total / 60)} min in all.</p>` : '<p class="empty" style="padding:6px 0 12px">No tracks yet: listeners hear silence off air. Add one below.</p>'}
      <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px"><button class="btn primary" type="button" id="offsave">Save rotation</button></div>
      <div class="offadd"><b>Add a track</b>
        <div class="upl" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px"><label class="btn small" style="display:inline-flex;align-items:center">Upload audio<input type="file" accept="audio/*,.mp3,.wav,.aif,.aiff,.flac,.m4a,.ogg" id="offfile" multiple hidden></label>
        ${songs.length ? `<select id="offpick" style="min-height:34px;border:1px solid var(--ink);background:var(--paper)"><option value="">…or add a mix or track from the site</option>${songs.map(m => `<option value="${esc(m.id)}">${esc(m.title)} · ${esc(artistText(m))}</option>`).join('')}</select>` : ''}
        <small style="color:var(--grey)">You can choose several files at once. File names like “Title - Artist.mp3” fill in the credits.</small></div>
        <div class="bar" hidden><i></i></div><p class="jstate" id="offstate" aria-live="polite"></p></div>`;
    const list = $('offlist'), state = $('offstate'), bar = box.querySelector('.bar');
    if (list) list.addEventListener('click', e => {
      const li = e.target.closest('li'); if (!li) return;
      if (e.target.closest('[data-up]') && li.previousElementSibling) li.previousElementSibling.before(li);
      if (e.target.closest('[data-down]') && li.nextElementSibling) li.nextElementSibling.after(li);
      if (e.target.closest('[data-remove]')) { li.classList.toggle('gone'); e.target.textContent = li.classList.contains('gone') ? 'Keep' : 'Remove'; }
    });
    const again = () => { box.remove(); offAirBox(pane); };
    $('offsave').onclick = async () => {
      const tracks = list ? [...list.children].filter(li => !li.classList.contains('gone')).map(li => ({id: li.dataset.id, ...Object.fromEntries([...li.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value.trim()]))})) : [];
      const dropping = list ? list.querySelectorAll('.gone').length : 0;
      if (dropping && !confirm(`Remove ${dropping} track${dropping === 1 ? '' : 's'} from the off-air music?`)) return;
      try { await api.setStandby({shuffle: $('offshuffle').checked, tracks}); toast('Saved. The off-air stream follows within a few seconds.'); again(); } catch (err) { toast(err.message); }
    };
    // "01. Title - Artist feat. X.mp3" → title and artist
    const fromName = n => { const base = n.replace(/\.[^.]+$/, '').replace(/^\s*\d+[\s.\-_]+/, ''); const i = base.lastIndexOf(' - '); return i > 0 ? {title: base.slice(0, i).trim(), artist: base.slice(i + 3).trim()} : {title: base.trim(), artist: ''}; };
    $('offfile').onchange = async () => {
      const files = [...$('offfile').files]; if (!files.length) return;
      bar.hidden = false;
      try {
        for (const [n, file] of files.entries()) {
          state.textContent = `Uploading ${n + 1} of ${files.length}: ${file.name}`;
          const up = await api.uploadAudio(file, p => { bar.firstElementChild.style.width = `${Math.round(p * 100)}%`; });
          state.textContent = `Adding ${file.name} to the rotation…`;
          await api.addStandbyTrack({url: up.url, ...fromName(file.name)});
        }
        toast(`${files.length} track${files.length === 1 ? '' : 's'} added. Check the credits, then Save rotation if you change anything.`);
        again();
      } catch (err) { state.textContent = err.message; bar.hidden = true; }
    };
    if ($('offpick')) $('offpick').onchange = async () => {
      const m = songs.find(x => x.id === $('offpick').value); if (!m) return;
      state.textContent = `Adding ${m.title}… (a long mix takes a moment)`;
      try { await api.addStandbyTrack({url: m.audioUrl, title: m.title, artist: artistText(m)}); toast('Added.'); again(); } catch (err) { state.textContent = err.message; }
    };
  }

  // ---------------------------------------------------------------- overview: visits, listeners, plays, content
  // Site numbers come from migration 008 (daily totals only, no personal data); listener numbers from the radio
  // server (per show, and per hour on air).
  async function overviewView(pane) {
    pane.innerHTML = '<div class="pane-head"><h2>Overview</h2></div><p class="empty">Loading…</p>';
    const [st, bc, lv, cfr] = await Promise.allSettled([api.stats(70), api.broadcasts(500), api.live(), api.cloudflare(40)]);
    if (tab !== 'overview') return;
    const stats = st.status === 'fulfilled' ? st.value || [] : [];
    const shows = bc.status === 'fulfilled' ? bc.value || [] : [];
    const live = lv.status === 'fulfilled' ? lv.value : null;
    const cfDays = cfr.status === 'fulfilled' ? cfr.value || [] : [];
    const nbo = d => d.toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    const today = nbo(new Date());
    const ago = n => nbo(new Date(Date.now() - n * 864e5));
    const days = Array.from({length: 30}, (_, i) => ago(29 - i));
    const sum = (kind, from, to = today, key) => stats.reduce((t, r) => t + (r.kind === kind && r.day >= from && r.day <= to && (key === undefined || r.key === key) ? r.count : 0), 0);
    const byKey = (kind, from, pick = k => k) => { const m = new Map(); stats.forEach(r => { if (r.kind === kind && r.day >= from) { const k = pick(r.key); if (k) m.set(k, (m.get(k) || 0) + r.count); } }); return [...m].sort((a, b) => b[1] - a[1]); };
    const n = v => Number(v || 0).toLocaleString('en-GB');
    const change = (now, before) => !before ? (now ? '<small class="up">new</small>' : '') : `<small class="${now >= before ? 'up' : 'down'}">${now >= before ? '↑' : '↓'} ${Math.abs(Math.round((now - before) / before * 100))}% on the week before</small>`;
    const bars = (list, total) => list.length ? `<ol class="obars">${list.map(([k, v]) => `<li><span>${k}</span><b>${n(v)}</b><i style="width:${Math.max(2, Math.round(v / (total || list[0][1]) * 100))}%"></i></li>`).join('')}</ol>` : '<p class="empty small">Nothing yet.</p>';
    const mixName = id => { const m = (data.mixes || []).find(x => x.id === id); return m ? esc(m.title) : 'A removed mix'; };
    const pageName = k => k.startsWith('journal:') ? '' : esc({home: 'Home', live: 'Live', mixes: 'Mixes', artists: 'Artists', gallery: 'Gallery', journal: 'Journal'}[k] || k);
    const noStats = st.status === 'rejected';

    // Visitors per day, last 30 days
    const perDay = days.map(d => sum('visit', d, d));
    const top = Math.max(1, ...perDay);
    const chart = `<div class="ochart" role="img" aria-label="Visitors per day, last 30 days">${days.map((d, i) => `<span title="${esc(new Date(d + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}))}: ${perDay[i]} visitor${perDay[i] === 1 ? '' : 's'}" style="height:${Math.max(perDay[i] ? 4 : 1, Math.round(perDay[i] / top * 100))}%"></span>`).join('')}</div>
      <div class="oaxis"><span>${esc(new Date(days[0] + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}))}</span><span>Today</span></div>`;

    // Listening per hour on air (most listeners seen in each hour, last 30 days)
    const hours = new Map();
    stats.forEach(r => { if (r.kind === 'peak' && r.day >= days[0]) hours.set(r.key, Math.max(hours.get(r.key) || 0, r.count)); });
    const hourList = [...hours].sort((a, b) => a[0].localeCompare(b[0]));
    const hourTop = Math.max(1, ...hourList.map(h => h[1]));

    // Shows
    const done = shows.filter(r => r.ended_at);
    const mins = r => Math.max(0, (new Date(r.ended_at) - new Date(r.started_at)) / 60000);
    const hoursOnAir = done.reduce((t, r) => t + mins(r), 0) / 60;
    const best = shows.reduce((b, r) => (r.peak_listeners || 0) > (b?.peak_listeners || 0) ? r : b, null);
    const when = t => new Date(t).toLocaleDateString('en-GB', {timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short'});

    // Content
    const c = k => (data[k] || []);
    const pub = k => c(k).filter(r => r.published !== false).length;
    const drafts = k => c(k).length - pub(k);
    const upcoming = c('shows').filter(r => r.date && r.date >= today && r.published !== false).length;

    // Cloudflare's numbers for textures.co.ke (migration 010; UTC days), same 30 days
    const utc = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const cfDayList = Array.from({length: 30}, (_, i) => utc(29 - i));
    const cfIn = cfDays.filter(r => r.day >= cfDayList[0]);
    const cfTot = f => cfIn.reduce((t, r) => t + Number(r[f] || 0), 0);
    const cfCountries = (() => { const m = new Map(); cfIn.forEach(r => Object.entries(r.countries || {}).forEach(([k, v]) => m.set(k, (m.get(k) || 0) + v))); return [...m].sort((a, b) => b[1] - a[1]); })();
    let region = k => k; try { const dn = new Intl.DisplayNames(['en'], {type: 'region'}); region = k => { try { return dn.of(k) || k; } catch { return k; } }; } catch {}
    const cfPer = cfDayList.map(d => Number((cfIn.find(r => r.day === d) || {}).uniques || 0)), cfTop = Math.max(1, ...cfPer);
    const cfChart = `<div class="ochart" role="img" aria-label="Cloudflare unique visitors per day, last 30 days">${cfDayList.map((d, i) => `<span title="${esc(new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}))}: ${cfPer[i]}" style="height:${Math.max(cfPer[i] ? 4 : 1, Math.round(cfPer[i] / cfTop * 100))}%"></span>`).join('')}</div>
      <div class="oaxis"><span>${esc(new Date(cfDayList[0] + 'T12:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}))}</span><span>Today</span></div>`;
    const gbs = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.round(b / 1e6) + ' MB';
    const cfCard = cfDays.length ? `<section class="osec"><span class="osrc">Cloudflare · all traffic</span><h3>Unique visitors per day <small>last 30 days</small></h3>
        <div class="ominis"><div><small>Unique visitors</small><b>${n(cfTot('uniques'))}</b><span>each day, added up</span></div><div><small>Page views</small><b>${n(cfTot('page_views'))}</b></div><div><small>Requests</small><b>${n(cfTot('requests'))}</b><span>${cfTot('requests') ? Math.round(cfTot('cached') / cfTot('requests') * 100) + '% from cache' : ''}</span></div><div><small>Data served</small><b>${gbs(cfTot('bytes'))}</b></div><div><small>Threats blocked</small><b>${n(cfTot('threats'))}</b></div></div>
        ${cfChart}<p class="ometa">Every device that reaches textures.co.ke, including search engines and bots, so it’s higher than the site’s own count. Website only (the radio stream isn’t counted here). Days follow UTC; copied every hour and kept beyond Cloudflare’s one-year limit. Starts ${esc(new Date(cfDays[0].day + 'T12:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}))}.</p></section>`
      : `<section class="osec"><span class="osrc">Cloudflare · all traffic</span><h3>Cloudflare <small>not connected yet</small></h3><p class="empty small">Cloudflare’s numbers for textures.co.ke appear here once migration 010 is run and the token is on the radio server (set-cloudflare-token.sh).</p></section>`;
    const v7 = sum('visit', ago(6)), v7b = sum('visit', ago(13), ago(7));
    const p7 = sum('play', ago(6)), p7b = sum('play', ago(13), ago(7));
    const phone = sum('device', days[0], today, 'phone'), computer = sum('device', days[0], today, 'computer');
    const reads = byKey('view', days[0], k => k.startsWith('journal:') ? k.slice(8) : '').map(([id, v]) => [esc((c('posts').find(p => p.id === id) || {}).title || 'A removed piece'), v]);
    const played = byKey('play', days[0], k => k.startsWith('mix:') ? k.slice(4) : '').slice(0, 8).map(([id, v]) => [`${mixName(id)}<em>${n(sum('download', days[0], today, 'mix:' + id))} downloads</em>`, v]);

    pane.innerHTML = `<div class="pane-head"><h2>Overview</h2><div class="oacts"><button class="btn small primary" id="oreport">Funding report</button><button class="btn small" id="ocsv">Download numbers (CSV)</button><button class="btn small" id="orefresh">Refresh</button></div></div>
      ${noStats ? `<div class="msg">Visits and plays aren’t being counted yet: run <b>migration 008</b> (platform/supabase/migrations/008_stats.sql) in the Supabase SQL editor. Listener numbers and content below still work.</div>` : ''}
      <div class="otiles">
        <div class="otile ${live?.live ? 'onair' : ''}"><small>${live?.live ? 'On air now' : 'Off air'}</small><b>${live?.live ? n(live.listeners) : '–'}</b><span>${live?.live ? `listening${live.title ? ` · ${esc(live.title)}` : ''}` : 'Off-air music is playing'}</span></div>
        <div class="otile"><small>Visitors today</small><b>${n(sum('visit', today))}</b><span>${n(sum('view', today))} pages opened</span></div>
        <div class="otile"><small>Visitors, last 7 days</small><b>${n(v7)}</b><span>${change(v7, v7b)}</span></div>
        <div class="otile"><small>Plays, last 7 days</small><b>${n(p7)}</b><span>${change(p7, p7b)}</span></div>
        <div class="otile"><small>Most listeners at once</small><b>${n(best?.peak_listeners || 0)}</b><span>${best ? `${esc(best.title || 'A show')} · ${esc(when(best.started_at))}` : 'No shows yet'}</span></div>
      </div>

      <div class="opair">
        <section class="osec"><span class="osrc">Textures’ own count · people</span><h3>Visitors per day <small>last 30 days</small></h3>
          <div class="ominis"><div><small>Visitors</small><b>${n(sum('visit', days[0]))}</b><span>one browser, once a day</span></div><div><small>Pages viewed</small><b>${n(sum('view', days[0]))}</b></div><div><small>On phones</small><b>${phone + computer ? Math.round(phone / (phone + computer) * 100) + '%' : '–'}</b></div><div><small>Plays</small><b>${n(sum('play', days[0]))}</b></div><div><small>Downloads</small><b>${n(sum('download', days[0]))}</b></div></div>
          ${chart}<p class="ometa">Counted by the site itself: no bots, no staff pages, nothing personal. Counting began on 9 Dec 2026.</p></section>
        ${cfCard}
      </div>

      <div class="ogrid">
        <section class="osec"><h3>Most visited pages <small>30 days</small></h3>${bars(byKey('view', days[0], pageName))}</section>
        <section class="osec"><h3>Where visitors come from <small>30 days</small></h3>${bars(byKey('ref', days[0], k => esc(k === 'direct' ? 'Typed in, an app or a saved link' : k)).slice(0, 8))}
          ${phone + computer ? `<p class="osplit"><span style="width:${Math.round(phone / (phone + computer) * 100)}%"></span></p><p class="ometa">${Math.round(phone / (phone + computer) * 100)}% on phones · ${Math.round(computer / (phone + computer) * 100)}% on computers</p>` : ''}</section>
        ${cfCountries.length ? `<section class="osec"><span class="osrc">Cloudflare · all traffic</span><h3>Countries <small>requests, 30 days</small></h3>${bars(cfCountries.slice(0, 8).map(([k, v]) => [esc(region(k)), v]))}</section>` : ''}
        <section class="osec"><h3>Most played <small>30 days</small></h3>${bars(played)}
          <p class="ometa">Live stream pressed ${n(sum('play', days[0], today, 'live'))}× · off-air music ${n(sum('play', days[0], today, 'offair'))}×</p></section>
        <section class="osec"><h3>Listeners by hour on air <small>most at once, 30 days</small></h3>${hourList.length ? `<div class="ohours">${hourList.map(([h, v]) => `<span title="${h}:00 · ${v} listening" style="height:${Math.max(4, Math.round(v / hourTop * 100))}%"><em>${v}</em><i>${h}</i></span>`).join('')}</div>` : '<p class="empty small">Shows from now on are counted hour by hour.</p>'}</section>
      </div>

      <section class="osec"><h3>Shows <small>${n(shows.length)} broadcast${shows.length === 1 ? '' : 's'} · ${hoursOnAir.toFixed(1)} hours on air · average peak ${n(done.length ? Math.round(done.reduce((t, r) => t + (r.peak_listeners || 0), 0) / done.length) : 0)}</small></h3>
        ${shows.length ? `<table class="hist"><thead><tr><th>Date</th><th>Show</th><th>Length</th><th>Peak</th><th>Average</th></tr></thead><tbody>${shows.slice(0, 6).map(r => `<tr><td>${esc(when(r.started_at))}</td><td>${esc(r.title || 'Untitled')}</td><td>${r.ended_at ? `${Math.round(mins(r))} min` : 'on air'}</td><td>${n(r.peak_listeners)}</td><td>${n(r.avg_listeners)}</td></tr>`).join('')}</tbody></table><p class="ometa"><button class="switch" id="ohist">All shows in History →</button></p>` : '<p class="empty small">No shows yet.</p>'}</section>

      <div class="ogrid">
        ${reads.length ? `<section class="osec"><h3>Journal reads <small>30 days</small></h3>${bars(reads.slice(0, 8))}</section>` : ''}
        <section class="osec" id="ospace"><h3>Space for uploads <small>checking…</small></h3></section>
        <section class="osec"><h3>On the site</h3><ul class="ocount">
          <li><b>${pub('mixes')}</b> mixes and tracks${drafts('mixes') ? ` <small>+ ${drafts('mixes')} draft</small>` : ''}</li>
          <li><b>${pub('artists')}</b> artists${drafts('artists') ? ` <small>+ ${drafts('artists')} draft</small>` : ''}</li>
          <li><b>${pub('gallery')}</b> photos</li>
          <li><b>${pub('posts')}</b> journal pieces${drafts('posts') ? ` <small>+ ${drafts('posts')} draft</small>` : ''}</li>
          <li><b>${upcoming}</b> upcoming show${upcoming === 1 ? '' : 's'} listed</li></ul></section>
      </div>
      <p class="ometa onote">Counting began on 9 Dec 2026. Only daily totals are kept: no cookies, no IP addresses, nothing personal. A visitor is one browser’s first visit of the day; staff pages aren’t counted. Listeners on the off-air music aren’t counted (the server doesn’t report them).</p>`;
    spaceCard($('ospace'));
    $('orefresh').onclick = () => overviewView(pane);
    $('oreport').onclick = () => fundingReport();
    $('ocsv').onclick = () => exportNumbers();
    if ($('ohist')) $('ohist').onclick = () => { tab = 'history'; draw(); };
  }

  // Space for uploads (Overview): mixes and recordings in Cloudflare R2, images in Supabase storage, the radio
  // server's own disk. Loaded after the rest of the Overview so a slow answer never holds it up.
  async function spaceCard(box, fresh = false) {
    if (!box) return;
    const size = b => b >= 1e9 ? `${(b / 1e9).toFixed(b >= 1e11 ? 0 : 1).replace(/\.0$/, '')} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`;
    const count = (v, one) => `${Number(v || 0).toLocaleString('en-GB')} ${one}${v === 1 ? '' : 's'}`;
    const row = (name, used, cap, note) => {
      const pct = cap ? Math.min(100, Math.round(used / cap * 100)) : 0;
      return `<li class="ospace${pct >= 90 ? ' full' : pct >= 75 ? ' warn' : ''}"><div><b>${name}</b><span>${size(used)} of ${size(cap)} · ${size(Math.max(0, cap - used))} left</span></div><i><em style="width:${Math.max(1, pct)}%"></em></i><small>${note}</small></li>`;
    };
    let u;
    try { u = await api.storage(fresh); } catch (e) { box.innerHTML = `<h3>Space for uploads</h3><p class="empty small">${esc(e.message)}</p>`; return; }
    if (!box.isConnected) return;
    if (!u) { box.innerHTML = '<h3>Space for uploads</h3><p class="empty small">Needs the radio server.</p>'; return; }
    const rows = [];
    if (u.r2?.error) rows.push(`<li class="ospace"><div><b>Mixes and recordings</b></div><small>${esc(u.r2.error)}</small></li>`);
    else if (u.r2) { const left = Math.max(0, u.r2.freeBytes - u.r2.bytes); rows.push(row('Mixes and recordings', u.r2.bytes, u.r2.freeBytes, `${count(u.r2.files, 'file')} in Cloudflare R2. Free up to ${size(u.r2.freeBytes)}: about ${Math.floor(left / 86e6)} more hours of recordings. Past that it keeps working at about $0.015 per GB a month.`)); }
    if (u.images?.error) rows.push(`<li class="ospace"><div><b>Images</b></div><small>${esc(u.images.error)}</small></li>`);
    else if (u.images) rows.push(row('Images', u.images.bytes, u.images.limitBytes, `${count(u.images.files, 'image')}: posters, covers, gallery and journal pictures (Supabase, free plan limit). New uploads are made smaller automatically.`));
    if (u.disk) rows.push(row('Radio server disk', u.disk.total - u.disk.free, u.disk.total, 'Recordings wait here until they’re uploaded, and the off-air music lives here.'));
    const when = u.checked ? new Date(u.checked).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi'}) : '';
    box.innerHTML = `<h3>Space for uploads <small>checked ${esc(when)} · <button class="switch" type="button" id="ospacefresh">Check again</button></small></h3><ul class="ocount">${rows.join('') || '<li>Nothing to show yet.</li>'}</ul>`;
    $('ospacefresh').onclick = () => { box.querySelector('h3 small').textContent = 'checking…'; spaceCard(box, true); };
  }

  // ---------------------------------------------------------------- keeping the numbers: CSV and a funding report
  // Everything since counting began, for spreadsheets (two files) or a printable report (Print → Save as PDF).
  const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = rows => rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n';
  const saveFile = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  const showMins = r => r.ended_at ? Math.max(0, Math.round((new Date(r.ended_at) - new Date(r.started_at)) / 60000)) : '';
  async function allNumbers() {
    const [stats, shows, cf] = await Promise.all([api.stats('all'), api.broadcasts(500), api.cloudflare('all')]);
    return {stats: stats || [], shows: (shows || []).slice().reverse(), cf: cf || []};
  }
  async function exportNumbers() {
    toast('Preparing…');
    try {
      const {stats, shows, cf} = await allNumbers();
      const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
      saveFile(`textures-daily-numbers-${today}.csv`, csv([['day', 'what', 'detail', 'count'], ...stats.map(r => [r.day, r.kind, r.key, r.count])]));
      setTimeout(() => saveFile(`textures-shows-${today}.csv`, csv([['started (UTC)', 'ended (UTC)', 'show', 'sent with', 'minutes', 'peak listeners', 'average listeners'], ...shows.map(r => [r.started_at, r.ended_at || '', r.title || '', r.source === 'butt' ? 'BUTT' : 'Go live', showMins(r), r.peak_listeners ?? 0, r.avg_listeners ?? 0])])), 600);
      if (cf.length) setTimeout(() => saveFile(`textures-cloudflare-${today}.csv`, csv([['day (UTC)', 'unique visitors', 'page views', 'requests', 'from cache', 'data served (MB)', 'threats blocked', 'top countries (requests)'], ...cf.map(r => [r.day, r.uniques, r.page_views, r.requests, r.cached, Math.round(r.bytes / 1e6), r.threats, Object.entries(r.countries || {}).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${v}`).join('; ')])])), 1200);
      toast(cf.length ? 'Three files downloaded: daily numbers, shows and Cloudflare.' : 'Two files downloaded: daily numbers and shows.');
    } catch (e) { toast(e.message); }
  }
  async function fundingReport() {
    const win = window.open('', '_blank');
    if (!win) return toast('Allow pop-ups for this page to open the report.');
    win.document.write('<p style="font:16px system-ui;padding:24px">Preparing the report…</p>');
    let all;
    try { all = await allNumbers(); } catch (e) { win.document.body.innerHTML = `<p style="font:16px system-ui;padding:24px">${esc(e.message)}</p>`; return; }
    const {stats, shows, cf} = all;
    const cfSum = f => cf.reduce((t, r) => t + Number(r[f] || 0), 0);
    const cfC = (() => { const m = new Map(); cf.forEach(r => Object.entries(r.countries || {}).forEach(([k, v]) => m.set(k, (m.get(k) || 0) + v))); return [...m].sort((a, b) => b[1] - a[1]); })();
    let regionName = k => k; try { const dn = new Intl.DisplayNames(['en'], {type: 'region'}); regionName = k => { try { return dn.of(k) || k; } catch { return k; } }; } catch {}
    const n = v => Number(v || 0).toLocaleString('en-GB');
    const tot = (kind, test = () => true) => stats.reduce((t, r) => t + (r.kind === kind && test(r) ? r.count : 0), 0);
    const first = stats.reduce((m, r) => (!m || r.day < m ? r.day : m), '') || new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    const longDay = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    const done = shows.filter(r => r.ended_at);
    const hours = done.reduce((t, r) => t + showMins(r), 0) / 60;
    const peak = shows.reduce((m, r) => Math.max(m, r.peak_listeners || 0), 0);
    const avgPeak = done.length ? Math.round(done.reduce((t, r) => t + (r.peak_listeners || 0), 0) / done.length) : 0;
    const phone = tot('device', r => r.key === 'phone'), computer = tot('device', r => r.key === 'computer');
    const group = (kind, pick = k => k) => { const m = new Map(); stats.forEach(r => { if (r.kind === kind) { const k = pick(r.key); if (k) m.set(k, (m.get(k) || 0) + r.count); } }); return [...m].sort((a, b) => b[1] - a[1]); };
    const mixTitle = id => (data.mixes || []).find(m => m.id === id)?.title || 'A removed mix';
    const pages = group('view', k => k.startsWith('journal:') ? 'Journal pieces' : ({home: 'Home', live: 'Live', mixes: 'Mixes', artists: 'Artists', gallery: 'Gallery', journal: 'Journal'}[k] || k));
    const refs = group('ref', k => k === 'direct' ? 'Direct (typed in, apps, saved links)' : k).slice(0, 10);
    const mixes = group('play', k => k.startsWith('mix:') ? k.slice(4) : '').slice(0, 10).map(([id, v]) => [mixTitle(id), v, tot('download', r => r.key === 'mix:' + id)]);
    // Month by month
    const months = new Map();
    const mo = d => d.slice(0, 7);
    const row = k => months.get(k) || (months.set(k, {visits: 0, views: 0, plays: 0, downloads: 0, shows: 0, mins: 0, peak: 0, cf: 0}), months.get(k));
    stats.forEach(r => { const m = row(mo(r.day)); if (r.kind === 'visit') m.visits += r.count; if (r.kind === 'view') m.views += r.count; if (r.kind === 'play') m.plays += r.count; if (r.kind === 'download') m.downloads += r.count; });
    cf.forEach(r => { row(mo(r.day)).cf += Number(r.uniques || 0); });
    shows.forEach(r => { const m = row(mo(new Date(r.started_at).toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'}))); m.shows++; m.mins += Number(showMins(r) || 0); m.peak = Math.max(m.peak, r.peak_listeners || 0); });
    const monthName = k => new Date(k + '-15T12:00:00').toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});
    const c = k => (data[k] || []).filter(r => r.published !== false).length;
    const numCol = (rows, i) => rows.every(r => typeof r[i] === 'number' || /^\d+(\.\d+)?$/.test(String(r[i])));
    const table = (head, rows) => rows.length ? `<table><thead><tr>${head.map((h, i) => `<th${i && numCol(rows, i) ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((v, i) => `<td${i && numCol(rows, i) ? ' class="num"' : ''}>${typeof v === 'number' ? n(v) : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="none">Nothing recorded yet.</p>';
    win.document.open();
    win.document.write(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Textures audience report ${today}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.5 system-ui,-apple-system,sans-serif;color:#000;max-width:860px;margin:0 auto;padding:32px 24px}h1{font-size:30px;margin:0 0 4px;text-transform:uppercase;letter-spacing:-.01em}h2{font-size:15px;text-transform:uppercase;letter-spacing:.06em;border-bottom:2px solid #000;padding-bottom:6px;margin:30px 0 12px}.sub{color:#555;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #000}.grid div{padding:12px;border-right:1px solid #000;border-bottom:1px solid #000;margin:0 -1px -1px 0}.grid b{display:block;font-size:26px}.grid small{text-transform:uppercase;font-size:11px;letter-spacing:.08em}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ccc}th{border-bottom:1px solid #000;font-size:12px;text-transform:uppercase;letter-spacing:.05em}td.num,th.num{text-align:right}.none{color:#555}.notes{color:#444;font-size:13px}.bar{margin:20px 0}.bar button{font:700 13px system-ui;text-transform:uppercase;letter-spacing:.06em;padding:10px 16px;background:#000;color:#fff;border:0;cursor:pointer}@media print{.bar{display:none}body{padding:0}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}}@media (max-width:640px){.grid{grid-template-columns:1fr 1fr}}</style></head><body>
<div class="bar"><button onclick="print()">Print or save as PDF</button></div>
<h1>Textures: audience and activity</h1>
<p class="sub">Textures, Nairobi · textures.co.ke · ${esc(longDay(first))} to ${esc(longDay(today))} · prepared ${esc(longDay(today))}</p>
<h2>At a glance</h2>
<div class="grid">
<div><small>Website visitors</small><b>${n(tot('visit'))}</b></div><div><small>Pages viewed</small><b>${n(tot('view'))}</b></div><div><small>Plays</small><b>${n(tot('play'))}</b></div><div><small>Mix downloads</small><b>${n(tot('download'))}</b></div>
<div><small>Live shows</small><b>${n(shows.length)}</b></div><div><small>Hours broadcast</small><b>${hours.toFixed(1)}</b></div><div><small>Most listeners at once</small><b>${n(peak)}</b></div><div><small>Average peak per show</small><b>${n(avgPeak)}</b></div>
<div><small>Mixes and tracks online</small><b>${n(c('mixes'))}</b></div><div><small>Artists featured</small><b>${n(c('artists'))}</b></div><div><small>Journal pieces</small><b>${n(c('posts'))}</b></div><div><small>Visitors on phones</small><b>${phone + computer ? Math.round(phone / (phone + computer) * 100) + '%' : '–'}</b></div>
${cf.length ? `<div><small>All traffic: unique visitors (Cloudflare)</small><b>${n(cfSum('uniques'))}</b></div><div><small>Page views (Cloudflare)</small><b>${n(cfSum('page_views'))}</b></div><div><small>Countries reached</small><b>${n(cfC.length)}</b></div><div><small>Threats blocked</small><b>${n(cfSum('threats'))}</b></div>` : ''}
</div>
<h2>Month by month</h2>
${table(['Month', 'Visitors', 'Pages viewed', 'Plays', 'Downloads', 'Shows', 'Hours on air', 'Most listeners', ...(cf.length ? ['All traffic (Cloudflare)'] : [])], [...months].sort((a, b) => a[0].localeCompare(b[0])).map(([k, m]) => [monthName(k), m.visits, m.views, m.plays, m.downloads, m.shows, (m.mins / 60).toFixed(1), m.peak, ...(cf.length ? [m.cf] : [])]))}
<h2>Live shows</h2>
${table(['Date', 'Show', 'Minutes', 'Most listeners', 'Average listeners'], shows.map(r => [new Date(r.started_at).toLocaleDateString('en-GB', {timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', year: 'numeric'}), r.title || 'Untitled', Number(showMins(r) || 0), r.peak_listeners || 0, r.avg_listeners || 0]))}
<h2>Most played mixes</h2>
${table(['Mix', 'Plays', 'Downloads'], mixes)}
<p class="notes">The live stream was started ${n(tot('play', r => r.key === 'live'))} times during shows and the off-air music ${n(tot('play', r => r.key === 'offair'))} times.</p>
${cf.length ? `<h2>Where the audience is (Cloudflare)</h2>${table(['Country', 'Requests'], cfC.slice(0, 15).map(([k, v]) => [regionName(k), v]))}` : ''}
<h2>How people find Textures</h2>
${table(['Came from', 'Visitors'], refs)}
<h2>Most visited pages</h2>
${table(['Page', 'Views'], pages)}
<h2>How these numbers are counted</h2>
<p class="notes">Website numbers are counted by the Textures site itself as daily totals only: no cookies, no IP addresses and nothing that identifies a person. A visitor is one browser's first visit on a given day (someone who comes back on three days counts three times; two people on one phone count once). Staff pages are not counted. Listener numbers come from the Textures radio server, which checks every few seconds how many people are connected to the live stream (main and data-saver streams); "most listeners" is the highest count during a show and "average" the mean over the show. People listening to the off-air music between shows are not counted. Website counting began on ${esc(longDay(first))}.${cf.length ? ' Figures marked Cloudflare come from Cloudflare, which delivers the textures.co.ke website: they count every device that reached the site, including search engines and automated traffic, so they are higher than the site\'s own visitor count. They cover the website only, not the radio stream. Unique visitors are counted per day and added up; countries are by requests; days follow UTC.' : ''}</p>
</body></html>`);
    win.document.close();
  }

  async function historyView(pane) {
    pane.innerHTML = '<div class="pane-head"><h2>Show history</h2></div><p class="empty">Loading…</p>';
    let rows = [];
    try { rows = await api.broadcasts(100); } catch (e) { pane.querySelector('.empty').textContent = e.message; return; }
    const when = t => t ? new Date(t).toLocaleString('en-GB', {timeZone: 'Africa/Nairobi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '–';
    const mins = r => r.ended_at ? `${Math.max(1, Math.round((new Date(r.ended_at) - new Date(r.started_at)) / 60000))} min` : 'on air';
    pane.innerHTML = `<div class="pane-head"><h2>Show history</h2></div>${rows.length ? `<table class="hist"><thead><tr><th>Started</th><th>Show</th><th>From</th><th>Length</th><th>Peak</th><th>Average</th><th>Recording</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(when(r.started_at))}</td><td>${esc(r.title || 'Untitled')}</td><td>${r.source === 'butt' ? 'BUTT' : 'Go live'}</td><td>${esc(mins(r))}</td><td>${esc(r.peak_listeners ?? 0)}</td><td>${esc(r.avg_listeners ?? 0)}</td>
      <td>${r.mix_id ? 'Draft mix added' : r.recording_url ? 'Saved' : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">No shows yet. Every broadcast, from Go live or BUTT, is listed here with its listener numbers.</p>'}`;
  }

  // ---------------------------------------------------------------- recordings: preview, choose, order, join
  // Each Go live session is recorded. A night with a drop or a change of DJ can have several: listen to them,
  // tick the ones to keep, put them in order, preview each join, then join them into one draft mix.
  async function recordingsView(pane) {
    pane.innerHTML = '<div class="pane-head"><h2>Recordings</h2></div><p class="empty">Loading…</p>';
    let rows = [];
    try { rows = await api.broadcasts(300); } catch (e) { pane.querySelector('.empty').textContent = e.message; return; }
    const eat = t => new Date(t).toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    const hm = t => t ? new Date(t).toLocaleTimeString('en-GB', {timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit'}) : '…';
    const long = (a, b) => { const m = Math.max(1, Math.round((new Date(b) - new Date(a)) / 60000)); return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`; };
    const nightName = d => new Date(`${d}T12:00:00+03:00`).toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi'});
    // Group by night; the same file on several sessions (already joined) shows once.
    const nights = new Map();
    for (const r of rows.filter(r => r.recording_url && r.ended_at).reverse()) {
      const d = eat(r.started_at);
      if (!nights.has(d)) nights.set(d, []);
      const list = nights.get(d);
      const same = list.find(x => x.recording_url === r.recording_url);
      if (same) { same.ids.push(r.id); same.ended_at = r.ended_at; } else list.push({...r, ids: [r.id]});
    }
    if (!nights.size) { pane.innerHTML = '<div class="pane-head"><h2>Recordings</h2></div><p class="empty">Every Go live session is recorded and appears here after the show.</p>'; return; }
    const mixName = id => { const m = (data.mixes || []).find(x => x.id === id); return m ? `In Mixes: “${m.title}” (${m.published ? 'published' : 'draft'})` : 'Its mix was removed'; };
    pane.innerHTML = `<div class="pane-head"><h2>Recordings</h2></div>
      <p class="empty" style="padding:0 0 14px">Listen to each recording, tick the ones to keep and put them in order. Preview the joins, then join them into one mix. It’s saved as a draft in Mixes &amp; tracks for you to check and publish. Joining runs on the radio server and is turned off while someone is on air.</p>
      ${[...nights.entries()].reverse().map(([d, list]) => `<section class="night" data-night="${d}">
        <h3>${esc(nightName(d))} <small>${list.length} recording${list.length === 1 ? '' : 's'}</small></h3>
        <ol class="recs">${list.map((r, i) => `<li data-rec="${i}"><label class="pick"><input type="checkbox" ${list.length > 1 ? 'checked' : ''} aria-label="Use this recording"></label>
          <div class="rinfo"><b>${hm(r.started_at)}–${hm(r.ended_at)} · ${long(r.started_at, r.ended_at)}</b><small>${esc(r.title || 'Untitled')} · ${r.mix_id ? esc(mixName(r.mix_id)) : 'No mix'}</small>
          <audio class="prev" controls preload="none" src="${esc(audioSrc(r.recording_url))}"></audio></div>
          <div class="acts"><button class="btn small" type="button" data-up aria-label="Move up">↑</button><button class="btn small" type="button" data-down aria-label="Move down">↓</button></div></li>`).join('')}</ol>
        ${list.length > 1 ? `<div class="joinbar">
          <label class="field">Mix title<input data-title value="Textures ${esc(nightName(d).replace(/^\w+,? /, '').replace(/ \d{4}$/, ''))}" maxlength="200"></label>
          <label class="field">At each join<select data-fade><option value="0">Straight join</option><option value="2">2 s crossfade</option><option value="4" selected>4 s crossfade</option><option value="8">8 s crossfade</option></select></label>
          <label class="check"><input type="checkbox" data-clean checked> Remove the separate draft mixes (published ones stay)</label>
          <div class="acts"><button class="btn" type="button" data-preview>Preview the joins</button><button class="btn primary" type="button" data-join>Join into one mix</button></div>
          <p class="jstate" aria-live="polite"></p><div class="bar" hidden><i></i></div><div class="jresult"></div></div>` : ''}
      </section>`).join('')}`;

    pane.querySelectorAll('.night').forEach(sec => {
      const list = nights.get(sec.dataset.night);
      const ol = sec.querySelector('.recs');
      const order = () => [...ol.children].map(li => ({li, r: list[Number(li.dataset.rec)], on: li.querySelector('input').checked}));
      ol.addEventListener('click', e => {
        const li = e.target.closest('li'); if (!li) return;
        if (e.target.closest('[data-up]') && li.previousElementSibling) li.previousElementSibling.before(li);
        if (e.target.closest('[data-down]') && li.nextElementSibling) li.nextElementSibling.after(li);
      });
      if (!sec.querySelector('.joinbar')) return;
      const state = sec.querySelector('.jstate'), bar = sec.querySelector('.bar'), result = sec.querySelector('.jresult');
      const fade = () => Number(sec.querySelector('[data-fade]').value);

      // Preview: the last few seconds of each chosen recording running into the start of the next, with the
      // crossfade as it will sound. Plays in this browser from the stored files; nothing is made on the server.
      let stopPreview = null;
      sec.querySelector('[data-preview]').onclick = async e => {
        if (stopPreview) return stopPreview();
        const chosen = order().filter(x => x.on).map(x => x.r);
        if (chosen.length < 2) return toast('Tick at least two recordings.');
        const btn = e.target; btn.textContent = 'Stop preview';
        let stopped = false; const players = [];
        stopPreview = () => { stopped = true; players.forEach(a => a.pause()); stopPreview = null; btn.textContent = 'Preview the joins'; state.textContent = ''; };
        const load = url => new Promise((ok, no) => { const a = new Audio(); a.preload = 'metadata'; a.src = url; players.push(a); a.onloadedmetadata = () => ok(a); a.onerror = () => no(new Error('A recording couldn’t be loaded.')); });
        const wait = ms => new Promise(r => setTimeout(r, ms));
        try {
          for (let i = 0; i < chosen.length - 1 && !stopped; i++) {
            const f = fade(), lead = 8;
            state.textContent = `Join ${i + 1} of ${chosen.length - 1}: loading…`;
            const [a, b] = await Promise.all([load(audioSrc(chosen[i].recording_url)), load(audioSrc(chosen[i + 1].recording_url))]);
            if (stopped) break;
            a.currentTime = Math.max(0, a.duration - lead - f); b.currentTime = 0; a.volume = 1; b.volume = f ? 0 : 1;
            await a.play();
            state.textContent = `Join ${i + 1} of ${chosen.length - 1}: end of ${hm(chosen[i].started_at)} into the start of ${hm(chosen[i + 1].started_at)}${f ? ` (${f} s crossfade)` : ''}`;
            while (!stopped && a.currentTime < a.duration - f - 0.05 && !a.ended) await wait(40);
            if (stopped) break;
            b.play();
            const t0 = performance.now();
            while (!stopped && f && performance.now() - t0 < f * 1000) { const x = (performance.now() - t0) / (f * 1000); a.volume = Math.max(0, 1 - x); b.volume = Math.min(1, x); await wait(40); }
            a.pause(); b.volume = 1;
            await wait(lead * 1000);
            b.pause();
          }
        } catch (err) { toast(err.message); }
        if (!stopped) stopPreview?.();
      };

      sec.querySelector('[data-join]').onclick = async e => {
        const chosen = order().filter(x => x.on).map(x => x.r);
        if (chosen.length < 2) return toast('Tick at least two recordings to join.');
        const btn = e.target; btn.disabled = true; bar.hidden = false; bar.firstElementChild.style.width = '0%'; result.innerHTML = '';
        state.textContent = 'Starting…';
        try {
          const job = await api.stitch({broadcasts: chosen.flatMap(r => r.ids), crossfade: fade(), title: sec.querySelector('[data-title]').value.trim(), date: sec.dataset.night, removeDrafts: sec.querySelector('[data-clean]').checked});
          let st;
          for (;;) {
            await new Promise(r => setTimeout(r, 2000));
            st = await api.stitchStatus(job);
            bar.firstElementChild.style.width = `${Math.round((st.progress || 0) * 100)}%`;
            state.textContent = st.state === 'working' ? `Joining… ${Math.round((st.progress || 0) * 100)}% (a long night with crossfades takes a few minutes; you can leave this page open)` : '';
            if (st.state !== 'working') break;
          }
          if (st.state !== 'done') throw new Error(st.error || 'Joining failed.');
          data = await api.load({drafts: true});
          state.textContent = `Done: one mix, ${st.duration}. It’s a draft until you publish it.`;
          result.innerHTML = `${player(st.url)}<div class="acts"><button class="btn primary" type="button" data-open>Add artists and publish</button></div>`;
          result.querySelector('[data-open]').onclick = () => { tab = 'mixes'; const m = data.mixes.find(x => x.id === st.mixId); editing = m ? {kind: 'mixes', record: {...m}} : null; draw(); };
        } catch (err) { state.textContent = err.message; }
        btn.disabled = false; bar.hidden = true;
      };
    });
  }

  async function staffView(pane) {
    pane.innerHTML = '<div class="pane-head"><h2>Staff</h2></div><p class="empty">Loading…</p>';
    let people = [];
    try { people = await api.staff(); } catch (e) { pane.querySelector('.empty').textContent = e.message; return; }
    pane.innerHTML = `<div class="pane-head"><h2>Staff</h2></div>
      <p class="empty" style="padding:0 0 12px">People create their own account at this page (“New to Textures? Create an account”). They appear here with no access until you choose a role.</p>
      <ul class="rows">${people.map(p => `<li><div class="mono-img thumb" style="display:grid;place-items:center;filter:none;background:#000;color:#fff;font:700 20px var(--head)">${esc((p.display_name || p.email || '?').trim().charAt(0).toUpperCase())}</div>
        <div><b>${esc(p.display_name || '(no name)')}</b><small>${esc(p.email || 'email shows after the 005 database update')}</small></div>
        <div class="acts"><label class="field" style="margin:0"><span class="sr">Role</span><select data-role="${esc(p.id)}" ${p.id === me.id ? 'disabled title="You can’t change your own role"' : ''}>
          <option value="">No access</option>${Object.entries(ROLES).map(([v, l]) => `<option value="${v}" ${p.role === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div></li>`).join('')}</ul>`;
    pane.querySelectorAll('[data-role]').forEach(sel => sel.onchange = async () => {
      try { await api.setRole(sel.dataset.role, sel.value || null); toast('Role updated.'); } catch (e) { toast(e.message); staffView(pane); }
    });
  }

  api.onChange(what => { if (what === 'session' && !api.session()) authView(); });
  start();
})();
