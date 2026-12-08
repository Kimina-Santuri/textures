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

  // ---------------------------------------------------------------- fields per content type
  const F = (key, label, type = 'text', opts = {}) => ({key, label, type, ...opts});
  const KINDS = {
    shows: {label: 'Shows', one: 'show', title: r => r.title, sub: r => `${r.date || 'no date'} · ${r.start || ''}–${r.end || ''} · ${r.artist || ''}`, pic: r => r.poster,
      fields: [F('title', 'Title', 'text', {required: true}), F('artist', 'Artist / host'), F('date', 'Date', 'date', {required: true}), F('start', 'Starts', 'time'), F('end', 'Ends', 'time'),
        F('tags', 'Tags (separate with /)'), F('description', 'Description', 'textarea', {wide: true}), F('poster', 'Poster', 'image', {wide: true}),
        F('published', 'Published (visible on the site)', 'check'), F('featured', 'Featured (the big show at the top)', 'check')],
      blank: () => ({date: '', start: '19:00', end: '22:00', published: false, featured: false})},
    mixes: {label: 'Mixes', one: 'mix', title: r => r.title, sub: r => `${r.date || ''} · ${r.artist || ''}${r.audioUrl ? '' : ' · no audio yet'}`, pic: r => r.artwork,
      fields: [F('title', 'Title', 'text', {required: true}), F('artist', 'Artist'), F('date', 'Date', 'date'), F('duration', 'Length (e.g. 1 hr 30 min)'), F('tags', 'Tags (separate with /)'),
        F('artwork', 'Artwork', 'image', {wide: true}), F('audioUrl', 'Audio address (recordings fill this in automatically)', 'url', {wide: true}), F('published', 'Published', 'check')],
      blank: () => ({published: false})},
    artists: {label: 'Artists', one: 'artist', title: r => r.name, sub: r => [r.role, r.location].filter(Boolean).join(' · '), pic: r => r.photo,
      fields: [F('name', 'Name', 'text', {required: true}), F('role', 'Role (e.g. DJ / Producer)'), F('kind', 'Type (Resident, Guest…)'), F('location', 'Location'), F('tags', 'Tags (separate with /)'),
        F('website', 'Website', 'url'), F('bio', 'Bio', 'textarea', {wide: true}), F('photo', 'Photo', 'image', {wide: true}), F('published', 'Published', 'check')],
      blank: () => ({published: false})},
    gallery: {label: 'Gallery', one: 'photo', title: r => r.caption || `Photo ${(r.image || '').split('/').pop()}`, sub: r => [r.place, r.date].filter(Boolean).join(' · '), pic: r => r.thumb || r.image,
      fields: [F('caption', 'Caption (optional)'), F('place', 'Place (optional)'), F('date', 'Date', 'date'), F('credit', 'Photo credit'), F('image', 'Photo', 'image', {wide: true, required: true}), F('published', 'Published', 'check')],
      blank: () => ({published: false})},
  };

  // ---------------------------------------------------------------- state
  let me = null;
  let data = null;
  let tab = 'shows';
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
    const t = [...Object.entries(KINDS).map(([k, v]) => [k, v.label]), ['station', 'Station']];
    if (['broadcaster', 'admin'].includes(me.role)) t.push(['golive', 'Go live']);
    t.push(['history', 'History']);
    if (me.role === 'admin') t.push(['staff', 'Staff']);
    return t;
  }
  function draw() {
    app.innerHTML = `<nav class="tabs" role="tablist">${tabsFor().map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</nav><div class="pane" id="pane"></div>`;
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; editing = null; draw(); });
    const pane = $('pane');
    if (KINDS[tab]) return listView(pane, tab);
    if (tab === 'station') return stationView(pane);
    if (tab === 'golive') {
      pane.innerHTML = '<div id="posterbox"></div><div id="golive"></div><p class="empty">BUTT still works as a backup: same server, its own settings.</p>';
      posterBox($('posterbox'));
      return TexturesGoLive.mount($('golive'));
    }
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
      if (f.type === 'textarea') return `<label class="field wide">${esc(f.label)}<textarea name="${f.key}" maxlength="4000">${esc(v)}</textarea></label>`;
      if (f.type === 'image') return `<div class="field wide">${esc(f.label)}<div class="imgfield">${thumb(v)}<div><input name="${f.key}" value="${esc(v)}" placeholder="Upload, or paste an https:// image address" ${f.required ? 'required' : ''}>
          <div class="upl" style="margin-top:6px"><label class="btn small" style="display:inline-flex;align-items:center">Upload image<input type="file" accept="image/jpeg,image/png,image/webp" data-upload="${f.key}" hidden></label><small style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--grey)">JPEG, PNG or WebP, under 4 MB</small></div></div></div></div>`;
      return `<label class="field ${f.wide ? 'wide' : ''}">${esc(f.label)}<input name="${f.key}" type="${f.type}" value="${esc(v)}" ${f.required ? 'required' : ''} maxlength="${f.type === 'url' ? 600 : 200}"></label>`;
    };
    box.innerHTML = `<form class="edit" id="editform"><h3 class="wide" style="margin:0 0 12px;font:700 16px var(--head);text-transform:uppercase">${r.id ? 'Edit' : 'New'} ${K.one}</h3>
      ${K.fields.map(input).join('')}
      <div class="acts"><button class="btn primary" type="submit">Save</button><button class="btn" type="button" id="cancel">Cancel</button></div></form>`;
    box.scrollIntoView({behavior: 'smooth', block: 'start'});
    $('cancel').onclick = () => { editing = null; box.innerHTML = ''; };
    box.querySelectorAll('[data-upload]').forEach(el => el.onchange = async () => {
      const file = el.files[0]; if (!file) return;
      const field = box.querySelector(`input[name="${el.dataset.upload}"]`);
      toast('Uploading…');
      try { field.value = await api.uploadImage(file); field.closest('.imgfield').querySelector('.thumb').outerHTML = thumb(field.value); toast('Uploaded. Remember to save.'); }
      catch (e) { toast(e.message); }
    });
    $('editform').onsubmit = async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const rec = {...r};
      for (const fd of K.fields) rec[fd.key] = fd.type === 'check' ? f.get(fd.key) === 'on' : String(f.get(fd.key) ?? '').trim();
      if (kind === 'gallery') rec.thumb = rec.thumb && r.image === rec.image ? rec.thumb : rec.image;
      if (kind === 'shows' && rec.end && rec.start && rec.end <= rec.start) return toast('The show must end after it starts.');
      if (!rec.id) rec.id = crypto.randomUUID();
      const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
      try {
        // Only one featured show at a time (the database insists): unfeature the others first.
        if (kind === 'shows' && rec.featured) for (const other of data.shows.filter(s => s.featured && s.id !== rec.id)) await api.save('shows', {...other, featured: false});
        await api.save(kind, rec);
        editing = null; toast('Saved.'); await reload();
      } catch (err) { btn.disabled = false; toast(err.message); }
    };
  }

  // Poster or photo for today's livestream: kept as today's show (id live-YYYY-MM-DD, published) so the live page
  // can show it beside the player. One per day; replace or remove it any time, even mid-show.
  function posterBox(box) {
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    const id = `live-${today}`;
    const current = (data.shows || []).find(sh => sh.id === id);
    const poster = current?.poster || '';
    box.innerHTML = `<form class="edit" id="posterform"><h3 class="wide" style="margin:0 0 6px;font:700 16px var(--head);text-transform:uppercase">Poster for today’s livestream</h3>
      <p class="wide" style="margin:0 0 12px;color:var(--grey);font-size:14px">Optional. Shown on the live page (textures.co.ke/live.html) next to the Listen live button, today only.</p>
      <div class="field wide"><div class="imgfield">${thumb(poster)}<div><input name="poster" value="${esc(poster)}" placeholder="Upload, or paste an https:// image address">
        <div class="upl" style="margin-top:6px"><label class="btn small" style="display:inline-flex;align-items:center">Upload poster<input type="file" accept="image/jpeg,image/png,image/webp" id="posterfile" hidden></label>
        <small style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--grey)">JPEG, PNG or WebP, under 4 MB</small></div></div></div></div>
      <div class="acts"><button class="btn primary" type="submit">Save poster</button>${poster ? '<button class="btn" type="button" id="posterremove">Remove poster</button>' : ''}</div></form>`;
    const field = box.querySelector('input[name="poster"]');
    $('posterfile').onchange = async () => {
      const file = $('posterfile').files[0]; if (!file) return;
      toast('Uploading…');
      try { field.value = await api.uploadImage(file); box.querySelector('.thumb').outerHTML = thumb(field.value); toast('Uploaded. Press Save poster.'); } catch (e) { toast(e.message); }
    };
    const save = async url => {
      const rec = {...(current || {}), id, title: current?.title || 'Livestream', artist: current?.artist || '', date: today, start: '00:00', end: '23:59', poster: url, published: true, featured: false};
      await api.save('shows', rec);
      data = await api.load({drafts: true});
    };
    $('posterform').onsubmit = async e => {
      e.preventDefault();
      if (!img(field.value.trim())) return toast('Upload a poster first, or paste an https:// image address.');
      try { await save(field.value.trim()); toast('Poster saved. It’s on the live page now.'); posterBox(box); } catch (err) { toast(err.message); }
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
    };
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
