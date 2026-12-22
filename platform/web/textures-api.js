/* Textures platform client: the one interface every design talks to.

   Designs never touch storage, Supabase or the radio server directly. They call:

     const data = await TexturesAPI.load();        // { station, shows, mixes, artists, gallery } (published only)
     const all  = await TexturesAPI.load({drafts: true}); // staff: everything
     await TexturesAPI.save('shows', record);       // staff only (insert or update by id)
     await TexturesAPI.remove('gallery', id);       // staff only
     await TexturesAPI.saveStation(station);        // staff only
     const live = await TexturesAPI.live();         // { live, since, title, dj, source, listeners, streamUrl, liteUrl }
     await TexturesAPI.signIn(email, password); TexturesAPI.session(); TexturesAPI.signOut();
     TexturesAPI.onChange(fn);                      // content or sign-in changed

   The data shape is the one the mockups already use, so any design plugs in unchanged:
     station {tagline, intro, hours, live}
     shows   {id, title, artist, date, start, end, tags, description, poster, published, featured}
     mixes   {id, title, artist, date, duration, tags, artwork, audioUrl, published, kind ('mix'|'track'), artistIds, description}
     artists {id, name, role, kind, location, tags, bio, photo, website, placeholder, published}
     gallery {id, image, thumb, caption, place, date, credit, published}
     posts   {id, title, kind ('article'|'interview'|'review'|'notes'|'news'), author, date, cover, coverCredit, excerpt,
              body, mixIds, artistIds, published}   (the Journal)

   Local mode (no supabaseUrl in config): content lives in this browser (same storage as the mockups),
   sign-in is a local stand-in, and live() reports off air. Supabase mode: content comes from the
   database through its REST API (no SDK, no build step); row-level security decides who may write. */
(() => {
  const cfg = window.TEXTURES_CONFIG || {};
  // The 64 kbps data-saver stream sits beside the main one (…/live → …/lite) unless config says otherwise.
  const liteUrl = () => cfg.liteUrl || (cfg.streamUrl ? cfg.streamUrl.replace(/\/live$/, '/lite') : '');
  const KINDS = ['shows', 'mixes', 'artists', 'gallery', 'posts'];
  const POST_KINDS = ['article', 'interview', 'review', 'notes', 'news'];
  const ids = v => (Array.isArray(v) ? v.map(String) : []);
  const listeners = new Set();
  const emit = what => listeners.forEach(fn => { try { fn(what); } catch { /* a design's handler failed */ } });
  const clone = v => JSON.parse(JSON.stringify(v));
  const mode = cfg.supabaseUrl && cfg.supabaseAnonKey ? 'supabase' : 'local';

  // --- Mapping between the design shape and database columns (Postgres reserves "end", etc.). ---
  const toRow = {
    shows: r => ({id: r.id, title: r.title, artist: r.artist, show_date: r.date, start_time: r.start, end_time: r.end, tags: r.tags || '', description: r.description || '', poster: r.poster || '', published: !!r.published, featured: !!r.featured, position: r.position ?? 0}),
    mixes: r => ({id: r.id, title: r.title, artist: r.artist, mix_date: r.date, duration: r.duration || '', tags: r.tags || '', artwork: r.artwork || '', audio_url: r.audioUrl || '', published: !!r.published, position: r.position ?? 0, kind: r.kind === 'track' ? 'track' : 'mix', artist_ids: Array.isArray(r.artistIds) ? r.artistIds : [], description: r.description || ''}),
    artists: r => ({id: r.id, name: r.name, role: r.role || '', kind: r.kind || '', location: r.location || '', tags: r.tags || '', bio: r.bio || '', photo: r.photo || '', website: r.website || '', placeholder: !!r.placeholder, published: !!r.published, position: r.position ?? 0}),
    gallery: r => ({id: r.id, image: r.image, thumb: r.thumb || '', caption: r.caption, place: r.place || '', photo_date: r.date || null, credit: r.credit || '', published: !!r.published, position: r.position ?? 0}),
    posts: r => ({id: r.id, title: r.title, kind: POST_KINDS.includes(r.kind) ? r.kind : 'article', author: r.author || '', post_date: r.date || new Date().toISOString().slice(0, 10), cover: r.cover || '', cover_credit: r.coverCredit || '', excerpt: r.excerpt || '', body: r.body || '', mix_ids: ids(r.mixIds), artist_ids: ids(r.artistIds), published: !!r.published, position: r.position ?? 0}),
  };
  const fromRow = {
    shows: r => ({id: r.id, title: r.title, artist: r.artist, date: r.show_date, start: (r.start_time || '').slice(0, 5), end: (r.end_time || '').slice(0, 5), tags: r.tags, description: r.description, poster: r.poster, published: r.published, featured: r.featured, position: r.position}),
    mixes: r => ({id: r.id, title: r.title, artist: r.artist, date: r.mix_date, duration: r.duration, tags: r.tags, artwork: r.artwork, audioUrl: r.audio_url, published: r.published, position: r.position, kind: r.kind || 'mix', artistIds: r.artist_ids || [], description: r.description || ''}),
    artists: r => ({id: r.id, name: r.name, role: r.role, kind: r.kind, location: r.location, tags: r.tags, bio: r.bio, photo: r.photo, website: r.website, placeholder: r.placeholder, published: r.published, position: r.position}),
    gallery: r => ({id: r.id, image: r.image, thumb: r.thumb, caption: r.caption, place: r.place, date: r.photo_date || '', credit: r.credit, published: r.published, position: r.position}),
    posts: r => ({id: r.id, title: r.title, kind: r.kind || 'article', author: r.author || '', date: r.post_date, cover: r.cover || '', coverCredit: r.cover_credit || '', excerpt: r.excerpt || '', body: r.body || '', mixIds: r.mix_ids || [], artistIds: r.artist_ids || [], published: r.published, position: r.position}),
  };
  const ORDER = {shows: 'show_date.asc', mixes: 'mix_date.desc', artists: 'position.asc,name.asc', gallery: 'position.asc', posts: 'post_date.desc,updated_at.desc'};

  // --- Local mode: the mockups' browser storage, so their editor and the designs share content. ---
  const LOCAL_KEY = 'textures.mockups.v1';
  const empty = () => ({station: {tagline: '', intro: '', hours: 'Every Tuesday · 19:00–22:00 EAT', live: false}, shows: [], mixes: [], artists: [], gallery: []});
  const local = {
    read() {
      // Prefer the mockups' own reader (it migrates older drafts); fall back to raw storage.
      if (window.Textures?.read) return window.Textures.read();
      try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || empty(); } catch { return empty(); }
    },
    write(value) {
      if (window.Textures?.save) return window.Textures.save(value);
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(value)); return true; } catch { return false; }
    },
    async load({drafts = false} = {}) {
      const v = clone(this.read());
      for (const k of KINDS) v[k] = (v[k] || []).filter(r => drafts || r.published);
      return v;
    },
    async save(kind, record) {
      const v = this.read();
      const list = v[kind] || (v[kind] = []);
      const at = list.findIndex(r => r.id === record.id);
      if (at < 0) list.push(clone(record)); else list[at] = clone(record);
      if (!this.write(v)) throw new Error('Browser storage is full or blocked.');
      return record;
    },
    async remove(kind, id) {
      const v = this.read();
      v[kind] = (v[kind] || []).filter(r => r.id !== id);
      if (!this.write(v)) throw new Error('Browser storage is full or blocked.');
    },
    async saveStation(station) {
      const v = this.read();
      v.station = {...v.station, ...station};
      if (!this.write(v)) throw new Error('Browser storage is full or blocked.');
    },
    async live() { return {live: false, since: null, title: '', dj: '', source: null, listeners: 0, streamUrl: cfg.streamUrl || '', liteUrl: liteUrl()}; },
  };

  // --- Supabase mode: REST (PostgREST) and Auth (GoTrue) over fetch. ---
  const SESSION_KEY = 'textures.session';
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { session = null; }
  const remember = s => { session = s; try { s ? sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)) : sessionStorage.removeItem(SESSION_KEY); } catch { /* private window */ } emit('session'); };

  async function call(path, {method = 'GET', body, headers = {}} = {}) {
    if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) await refresh();
    const res = await fetch(`${cfg.supabaseUrl}${path}`, {
      method,
      headers: {apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${session?.access_token || cfg.supabaseAnonKey}`, 'Content-Type': 'application/json', ...headers},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      let message = res.statusText;
      try { const j = await res.json(); message = j.message || j.error_description || j.msg || message; } catch { /* not JSON */ }
      throw new Error(res.status === 401 || res.status === 403 ? 'You need to sign in with a staff account for this.' : message);
    }
    return res.status === 204 ? null : res.json();
  }
  async function refresh() {
    if (!session?.refresh_token) return;
    try {
      const s = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {method: 'POST', headers: {apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json'}, body: JSON.stringify({refresh_token: session.refresh_token})});
      remember(s.ok ? await s.json() : null);
    } catch { remember(null); }
  }
  const supa = {
    async load({drafts = false} = {}) {
      // Row-level security returns only published rows to the public; drafts=true needs a staff session.
      const filter = drafts ? '' : '&published=eq.true';
      const [stationRows, ...lists] = await Promise.all([
        call('/rest/v1/station?select=*&id=eq.1'),
        // The Journal is newer (migration 007): if its table isn't there yet, the rest of the site still loads.
        ...KINDS.map(k => call(`/rest/v1/${k}?select=*${filter}&order=${ORDER[k]}`).catch(e => { if (k === 'posts') return []; throw e; })),
      ]);
      const s = stationRows[0] || {};
      const out = {station: {tagline: s.tagline || '', intro: s.intro || '', hours: s.hours || '', live: !!s.live}};
      KINDS.forEach((k, i) => { out[k] = (lists[i] || []).map(fromRow[k]); });
      return out;
    },
    async save(kind, record) {
      const rows = await call(`/rest/v1/${kind}?on_conflict=id`, {method: 'POST', body: [toRow[kind](record)], headers: {Prefer: 'resolution=merge-duplicates,return=representation'}});
      emit(kind);
      return fromRow[kind](rows[0]);
    },
    async remove(kind, id) { await call(`/rest/v1/${kind}?id=eq.${encodeURIComponent(id)}`, {method: 'DELETE'}); emit(kind); },
    async saveStation(station) {
      await call('/rest/v1/station?id=eq.1', {method: 'PATCH', body: {tagline: station.tagline, intro: station.intro, hours: station.hours}, headers: {Prefer: 'return=minimal'}});
      emit('station');
    },
    // Staff only (row-level security, migration 008): daily site numbers since `days` ago (Overview tab).
    // days = 'all' for everything since counting began (reports and exports).
    async stats(days = 60) {
      const since = days === 'all' ? '2000-01-01' : new Date(Date.now() - Math.max(1, Math.min(400, Number(days) || 60)) * 864e5).toISOString().slice(0, 10);
      const out = [];
      for (let from = 0; ; from += 10000) {   // pages of 10,000 rows (a busy year is a few thousand)
        const page = await call(`/rest/v1/site_stats?select=day,kind,key,count&day=gte.${since}&order=day.asc,kind.asc,key.asc&limit=10000&offset=${from}`);
        out.push(...page);
        if (page.length < 10000) return out;
      }
    },
    // Staff only (migration 010): Cloudflare's daily numbers for textures.co.ke, copied hourly by the radio server.
    async cloudflare(days = 60) {
      const since = days === 'all' ? '2000-01-01' : new Date(Date.now() - Math.max(1, Math.min(4000, Number(days) || 60)) * 864e5).toISOString().slice(0, 10);
      return call(`/rest/v1/cf_daily?select=day,requests,page_views,uniques,bytes,cached,threats,countries&day=gte.${since}&order=day.asc&limit=5000`);
    },
    // Staff only (row-level security): past shows with their listener numbers, newest first.
    async broadcasts(limit = 50) {
      const n = Math.max(1, Math.min(500, Number(limit) || 50));
      return call(`/rest/v1/broadcasts?select=id,title,source,status,started_at,ended_at,peak_listeners,avg_listeners,recording_url,mix_id&order=started_at.desc&limit=${n}`);
    },
    async live() {
      if (!cfg.relayUrl) return local.live();
      try {
        // The relay sends a few-second cache time and an ETag, so polling costs phones almost no data.
        const r = await fetch(`${cfg.relayUrl}/status`);
        const j = await r.json();
        return {live: !!j.live, since: j.since || null, title: j.title || '', dj: j.dj || '', source: j.source || null, listeners: j.listeners || 0, reconnecting: !!j.reconnecting, offair: j.offair || null, streamUrl: cfg.streamUrl || '', liteUrl: liteUrl()};
      } catch { return local.live(); }
    },
  };

  async function relayPost(path, body) {
    if (!cfg.relayUrl) throw new Error('This needs the radio server.');
    if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) await refresh();
    const r = await fetch(`${cfg.relayUrl}${path}`, {method: 'POST', headers: {Authorization: `Bearer ${session?.access_token || ''}`, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'The radio server didn’t accept that.');
    return j;
  }

  const impl = mode === 'supabase' ? supa : local;
  window.TexturesAPI = {
    mode,
    config: cfg,
    // Also: the Journal link in the site menus (class nav-journal) shows only once a piece is published.
    load: opts => impl.load(opts).then(d => {
      // A mix or track without its own cover uses that day's Go live poster (show id live-YYYY-MM-DD), so the night's
      // recording carries the night's poster and follows it if the poster is replaced (user, 2026-12-22). Public
      // pages only: the editor keeps the cover field empty, so a cover set there always wins.
      if (!opts?.drafts) {
        const posters = new Map((d.shows || []).filter(s => /^live-/.test(s.id || '') && s.poster).map(s => [s.date, s.poster]));
        (d.mixes || []).forEach(m => { if (!m.artwork && posters.has(m.date)) m.artwork = posters.get(m.date); });
      }
      if (!opts?.drafts && typeof document !== 'undefined') {
        const on = (d.posts || []).some(p => p.published !== false);
        document.querySelectorAll('.nav-journal').forEach(a => a.classList.toggle('on', on));
      }
      return d;
    }),
    save: async (kind, record) => {
      if (!KINDS.includes(kind)) throw new Error(`Unknown content type: ${kind}`);
      const r = await impl.save(kind, record);
      if (mode === 'local') emit(kind);
      return r;
    },
    remove: async (kind, id) => { if (!KINDS.includes(kind)) throw new Error(`Unknown content type: ${kind}`); await impl.remove(kind, id); if (mode === 'local') emit(kind); },
    saveStation: async station => { await impl.saveStation(station); if (mode === 'local') emit('station'); },
    live: () => impl.live(),
    // The Go live tab's poster for the next livestream (shows with id live-YYYY-MM-DD): today's, else the soonest
    // one coming up; null when there's none. Shown on the home page and on the live page beside the player.
    livePoster(shows) {
      const today = new Date().toLocaleDateString('en-CA', {timeZone: cfg.timezone || 'Africa/Nairobi'});
      const ok = v => { const t = String(v || ''); if (/^assets\/(bg\/)?[\w.-]+$/i.test(t)) return true; try { return new URL(t).protocol === 'https:'; } catch { return false; } };
      return (shows || []).filter(s => /^live-/.test(s.id || '') && s.published !== false && (s.date || '') >= today && ok(s.poster))
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] || null;
    },
    broadcasts: limit => (impl.broadcasts ? impl.broadcasts(limit) : Promise.resolve([])),
    stats: days => (impl.stats ? impl.stats(days) : Promise.resolve([])),
    // Cloudflare's numbers (empty until migration 010 and the server's token are in place).
    cloudflare: days => (impl.cloudflare ? impl.cloudflare(days).catch(() => []) : Promise.resolve([])),
    // Adds one to a daily count (migration 008): no cookies, no ids, fire and forget (never slows the page).
    count(kind, key = '') {
      if (mode !== 'supabase' || typeof fetch !== 'function') return;
      try {
        fetch(`${cfg.supabaseUrl}/rest/v1/rpc/count_hit`, {method: 'POST', keepalive: true,
          headers: {apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal'},
          body: JSON.stringify({p_kind: kind, p_key: String(key || '').slice(0, 120)})}).catch(() => {});
      } catch { /* counting must never break the page */ }
    },
    async signIn(email, password) {
      if (mode === 'local') { remember({local: true, user: {email}, access_token: 'local-dev'}); return session; }
      const r = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=password`, {method: 'POST', headers: {apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json'}, body: JSON.stringify({email, password})});
      if (!r.ok) throw new Error('Email or password not recognised.');
      remember(await r.json());
      return session;
    },
    async signOut() {
      if (mode === 'supabase' && session?.access_token) { try { await call('/auth/v1/logout', {method: 'POST'}); } catch { /* already signed out */ } }
      remember(null);
    },
    // Staff sign-up with their own email. The new account has no role until an admin grants one.
    // Returns {session} when Supabase signs them straight in, or {confirm: true} when it emails a link first.
    async signUp(email, password, name = '') {
      if (mode === 'local') { remember({local: true, user: {email}, access_token: 'local-dev'}); return {session}; }
      const r = await fetch(`${cfg.supabaseUrl}/auth/v1/signup`, {method: 'POST', headers: {apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json'}, body: JSON.stringify({email, password, data: {display_name: name}})});
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.msg || j.error_description || j.message || 'Sign-up failed.');
      if (j.access_token) { remember(j); return {session}; }
      return {confirm: true};
    },
    // The signed-in person's profile: {id, email, display_name, role}. role null = no access yet.
    async me() {
      if (mode === 'local') return session ? {id: 'local', email: session.user?.email || '', display_name: 'Local', role: 'admin'} : null;
      if (!session?.user?.id) return null;
      const rows = await call(`/rest/v1/profiles?select=*&id=eq.${session.user.id}`);
      const p = rows[0] || null;
      return p && {...p, email: p.email || session.user.email || ''};
    },
    // Admins: everyone who has signed up, and changing their role (null, 'editor', 'broadcaster', 'admin').
    async staff() {
      if (mode === 'local') return [];
      return call('/rest/v1/profiles?select=*&order=created_at.asc');
    },
    async setRole(id, role) {
      if (mode === 'local') return;
      await call(`/rest/v1/profiles?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', body: {role: role || null}, headers: {Prefer: 'return=minimal'}});
    },
    // Staff: upload a poster or photo to the public images bucket; returns its public address.
    // Every image is made smaller first (long side 1600 px, JPEG 0.85), so a 4 MB phone photo becomes a few hundred
    // KB for listeners on mobile data. Small images are kept as they are; if shrinking fails the original is used.
    async shrinkImage(file, max = 1600) {
      try {
        if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
        const bmp = await createImageBitmap(file);
        const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
        if (k === 1 && file.size < 700 * 1024) return file;
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
        return blob && blob.size < file.size ? new File([blob], 'image.jpg', {type: 'image/jpeg'}) : file;
      } catch { return file; }
    },
    async uploadImage(file) {
      if (!/^image\/(jpeg|png|webp)$/.test(file?.type || '')) throw new Error('Use a JPEG, PNG or WebP image.');
      file = await window.TexturesAPI.shrinkImage(file);
      if (file.size > 4 * 1024 * 1024) throw new Error('Images must be under 4 MB.');
      if (mode === 'local') return new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(file); });
      if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) await refresh();
      const ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[file.type];
      const name = `${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      const r = await fetch(`${cfg.supabaseUrl}/storage/v1/object/images/${name}`, {method: 'POST', headers: {apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${session?.access_token || ''}`, 'Content-Type': file.type, 'x-upsert': 'false'}, body: file});
      if (!r.ok) throw new Error(r.status === 403 || r.status === 401 ? 'Only staff can upload images.' : 'Upload failed.');
      return `${cfg.supabaseUrl}/storage/v1/object/public/images/${name}`;
    },
    // Staff: upload a song or mix through the radio server (converted to MP3 if needed, stored with the recordings).
    // onProgress(0–1) follows the upload; resolves {url, seconds, duration}.
    async uploadAudio(file, onProgress = () => {}) {
      if (!cfg.relayUrl) throw new Error('Audio uploads need the radio server.');
      if (!/\.(mp3|wav|aiff?|flac|m4a|mp4|aac|ogg|oga|opus)$/i.test(file?.name || '')) throw new Error('Use an audio file: MP3, WAV, AIFF, FLAC, M4A or OGG.');
      if (file.size > 800 * 1024 * 1024) throw new Error('Files must be under 800 MB.');
      if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) await refresh();
      return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open('POST', `${cfg.relayUrl}/upload?name=${encodeURIComponent(file.name)}`);
        x.setRequestHeader('Authorization', `Bearer ${session?.access_token || ''}`);
        x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
        x.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
        x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* not JSON */ } x.status === 200 ? resolve(j) : reject(new Error(j.error || 'The upload didn’t go through.')); };
        x.onerror = () => reject(new Error('The upload stopped. Check the connection and try again.'));
        x.send(file);
      });
    },
    // Staff: join a night's recordings (broadcast ids, in order) into one draft mix. Resolves the job id;
    // stitchStatus(job) gives {state: working|done|failed, progress, mixId, url, duration, error}.
    async stitch(opts) {
      if (!cfg.relayUrl) throw new Error('Joining recordings needs the radio server.');
      if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) await refresh();
      const r = await fetch(`${cfg.relayUrl}/stitch`, {method: 'POST', headers: {Authorization: `Bearer ${session?.access_token || ''}`, 'Content-Type': 'application/json'}, body: JSON.stringify(opts)});
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Couldn’t start joining.');
      return j.job;
    },
    // Staff: space used for uploads (radio server GET /storage): {r2: {bytes, files, freeBytes}, images: {bytes,
    // files, limitBytes}, disk: {free, total}, checked}; any part may carry {error} instead. Kept 10 min on the server.
    async storage(fresh = false) {
      if (!cfg.relayUrl) return null;
      if (session && session.expires_at && session.expires_at * 1000 < Date.now() + 30_000) await refresh();
      const r = await fetch(`${cfg.relayUrl}/storage${fresh ? '?fresh=1' : ''}`, {headers: {Authorization: `Bearer ${session?.access_token || ''}`}});
      if (!r.ok) throw new Error('The radio server didn’t answer.');
      return r.json();
    },
    async stitchStatus(job) {
      const r = await fetch(`${cfg.relayUrl}/stitch/${encodeURIComponent(job)}`);
      return r.json();
    },
    // The off-air rotation (what listeners hear when nobody is live): {shuffle, tracks: [{id, title, artist, album,
    // link, url, seconds}], now: the track playing}.
    async standby() {
      if (!cfg.relayUrl) return {shuffle: true, tracks: [], now: null};
      return (await fetch(`${cfg.relayUrl}/standby`)).json();
    },
    // Staff: add a track ({url of an uploaded file or a site mix, title, artist, album, link}), or save the whole
    // list ({shuffle, tracks in order with their credits}; tracks left out are removed).
    // Staff: a mono copy of audio in Textures storage. Resolves a job id; follow it with stitchStatus(job), whose url
    // is the mono file once state is done.
    mono: url => relayPost('/mono', {url}).then(j => j.job),
    addStandbyTrack: o => relayPost('/standby/tracks', o),
    setStandby: o => relayPost('/standby', o),
    session: () => session,
    accessToken: () => session?.access_token || '',
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // For tests and the setup guide.
    _map: {toRow, fromRow},
  };
  // Public pages count themselves for the Overview tab: one page view each, and once a day per browser a visit,
  // phone or computer, and where it came from. Staff pages aren't counted.
  if (typeof document !== 'undefined' && typeof location !== 'undefined' && mode === 'supabase' && !/admin/.test(location.pathname)) {
    const count = window.TexturesAPI.count;
    const page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
    const piece = new URLSearchParams(location.search).get('p');
    count('view', page === 'index' ? 'home' : page === 'journal' && piece ? `journal:${piece}` : page);
    const today = new Date().toLocaleDateString('en-CA', {timeZone: 'Africa/Nairobi'});
    let seen = null;
    try { seen = localStorage.getItem('textures.seen'); localStorage.setItem('textures.seen', today); } catch { /* private window */ }
    if (seen !== today) {
      count('visit');
      count('device', window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 760 ? 'phone' : 'computer');
      let from = 'direct';
      try {
        const h = document.referrer ? new URL(document.referrer).hostname.replace(/^(www|m|l|lm|mobile)\./, '') : '';
        if (h) from = h === location.hostname.replace(/^www\./, '') ? '' : h;
      } catch { /* odd referrer */ }
      if (from) count('ref', from);
    }
    document.addEventListener('click', e => {
      const a = e.target.closest?.('a[download]');
      if (a) count('download', `mix:${a.closest('[data-id]')?.dataset.id || (a.getAttribute('href') || '').split('/').pop()}`);
    }, true);
  }
  // Other tabs (e.g. the editor) changing local content.
  window.addEventListener?.('storage', e => { if (e.key === LOCAL_KEY) emit('content'); });
})();
