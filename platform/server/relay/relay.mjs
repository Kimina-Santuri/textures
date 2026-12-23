// Textures relay: browser Go live → Icecast, with sign-in checks, one broadcaster at a time, recording and status.
//
//   Browser (Go live page) ──WebSocket /live?token=…──► relay ──ffmpeg──► Icecast (MP3 for listeners)
//                                                          └──► recording (MP3) ──► R2 ──► draft mix in Supabase
//   GET  /status   on-air state for the website (CORS-enabled; a small cached snapshot, refreshed every POLL_MS,
//                  with an ETag so phones that poll it mostly get "304 Not Modified")
//   POST /stop     an admin ends the current broadcast (Authorization: Bearer <access token>)
//   GET  /health   for monitoring
//   POST /upload, POST /stitch, GET /stitch/<job>   staff media tools for the editor (see media.mjs)
//
// Also: a safety limiter on the stream and the recording (LIMIT_DB, default -1 dBFS; "off" to skip), and the show
// title and DJ name sent to Icecast as the now-playing text, so phones, VLC and car radios show them.
// When nobody is live, Icecast moves listeners to /standby (setup/standby.sh) instead of dropping them.
// Shows sent with BUTT (straight to Icecast) are noticed too: they appear in /status and in the broadcasts log.
// Every show's peak and average listener count (main + data-saver stream) is saved with its broadcast.
//
// Configuration comes from the environment (see .env.example). With no SUPABASE_URL it runs in local
// development mode: the token must equal DEV_TOKEN and nothing is uploaded. With OUTPUT_FILE set, the stream is
// written to that file instead of Icecast (used by the tests; no audio is played).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import crypto from 'node:crypto';
import {WebSocketServer} from 'ws';
import {putObject, uploadAndRemove} from './r2.mjs';
import {mediaTools} from './media.mjs';

const env = process.env;
const PORT = Number(env.PORT || 8787);
const HOST = env.HOST || '127.0.0.1';                 // behind Caddy/HTTPS on the server; never exposed directly
const ICECAST_URL = env.ICECAST_URL || '';            // icecast://source:PASSWORD@127.0.0.1:8000/live
const OUTPUT_FILE = env.OUTPUT_FILE || '';            // tests / dry runs: write the MP3 stream here instead
const RECORD_DIR = env.RECORD_DIR || path.resolve('recordings');
// A dropped browser connection holds the show this long (listeners hear the standby loop) so Go live can reconnect
// and carry on as the same broadcast, with one recording. 0 turns it off.
const RESUME_MS = Number(env.RESUME_MS ?? 120_000);
const STREAM_KBPS = Number(env.STREAM_KBPS || 128);
const RECORD_KBPS = Number(env.RECORD_KBPS || 192);
const ALLOWED_ORIGINS = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const SUPABASE_URL = env.SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = env.SUPABASE_SERVICE_KEY || '';   // server only, never in the website
const DEV_TOKEN = env.DEV_TOKEN || '';
const ICECAST_STATUS_URL = env.ICECAST_STATUS_URL || '';       // http://127.0.0.1:8000/status-json.xsl
const MAX_BUFFER_BYTES = Number(env.MAX_BUFFER_BYTES || 4 * 1024 * 1024);
const FFMPEG = env.FFMPEG || 'ffmpeg';
const LIMIT_DB = String(env.LIMIT_DB ?? '-1').trim();          // ceiling in dBFS, or 'off'
const POLL_MS = Math.max(500, Number(env.POLL_MS || 5000));     // how often Icecast is asked (status, listeners)
const BUTT_GRACE_MS = Number(env.BUTT_GRACE_MS || 15000);      // after Go live ends, Icecast may still list /live
const dev = !SUPABASE_URL;

if (!ICECAST_URL && !OUTPUT_FILE) console.warn('relay: no ICECAST_URL or OUTPUT_FILE set; broadcasts will be refused.');
if (dev && !DEV_TOKEN) console.warn('relay: local mode without DEV_TOKEN; all broadcasts will be refused.');
fs.mkdirSync(RECORD_DIR, {recursive: true});

const log = (...a) => console.log(new Date().toISOString(), ...a);
let current = null;   // {user, title, since, ffmpeg, socket, recordPath, parts, broadcastId, stats, held}
let external = null;
let media = null;     // staff media tools (media.mjs), set up with the web server  // a BUTT show seen on Icecast: {title, since, broadcastId, stats}
const newStats = () => ({peak: 0, sum: 0, n: 0});
const average = st => (st.n ? Math.round(st.sum / st.n) : 0);

// ---------------------------------------------------------------------------
// Who is this? Supabase checks the access token; the profile says whether they may broadcast.
// Works with either Supabase key type: the legacy service_role JWT (eyJ…, also sent as Bearer) or the newer
// secret key (sb_secret_…, sent only as apikey; Supabase's gateway turns it into service access itself).
const serviceHeaders = () => SUPABASE_SERVICE_KEY.startsWith('eyJ')
  ? {apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`}
  : {apikey: SUPABASE_SERVICE_KEY};
async function identify(token) {
  if (!token) return null;
  if (dev) return token === DEV_TOKEN ? {id: 'local-dev', email: 'local@dev', name: 'Local DJ', role: 'admin'} : null;
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, {headers: {apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${token}`}});
  if (!u.ok) return null;
  const user = await u.json();
  const p = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=role,display_name&id=eq.${user.id}`, {headers: serviceHeaders()});
  const profile = p.ok ? (await p.json())[0] : null;
  return {id: user.id, email: user.email, name: profile?.display_name || '', role: profile?.role || null};
}
const mayBroadcast = who => who && ['broadcaster', 'admin'].includes(who.role);

async function db(pathAndQuery, {method = 'GET', body, prefer} = {}) {
  if (dev) return null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    method,
    headers: {...serviceHeaders(), 'Content-Type': 'application/json', ...(prefer ? {Prefer: prefer} : {})},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Supabase ${method} ${pathAndQuery}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

// ---------------------------------------------------------------------------
// One broadcast: ffmpeg reads the browser's audio (WebM/Opus from Chrome, MP4/AAC from Safari) on stdin and
// writes two MP3s: the live stream (to Icecast) and a higher-quality recording.
// The limiter only touches peaks above the ceiling (no auto-level, so quiet passages stay quiet): a hot mixer
// can't push the MP3 into distortion for every listener. It can't undo clipping that happened before the sound card.
function limiterArgs() {
  if (/^off$/i.test(LIMIT_DB)) return [];
  const db = Math.min(0, Math.max(-12, Number(LIMIT_DB) || -1));
  return ['-af', `alimiter=limit=${Math.pow(10, db / 20).toFixed(4)}:attack=5:release=100:level=0`];
}

function startEncoder(recordPath, title) {
  const live = OUTPUT_FILE
    ? ['-f', 'mp3', '-y', OUTPUT_FILE]
    : ['-content_type', 'audio/mpeg', '-ice_name', 'Textures', '-ice_description', title || 'Live from Textures', '-f', 'mp3', ICECAST_URL];
  const limit = limiterArgs();
  const args = [
    '-hide_banner', '-loglevel', 'warning', '-fflags', '+genpts', '-i', 'pipe:0',
    '-map', '0:a', ...limit, '-c:a', 'libmp3lame', '-b:a', `${STREAM_KBPS}k`, '-ar', '44100', '-ac', '2', ...live,
    '-map', '0:a', ...limit, '-c:a', 'libmp3lame', '-b:a', `${RECORD_KBPS}k`, '-ar', '44100', '-ac', '2', '-f', 'mp3', '-y', recordPath,
  ];
  const ff = spawn(FFMPEG, args, {stdio: ['pipe', 'ignore', 'pipe']});
  ff.stderr.on('data', d => log('ffmpeg:', String(d).trim()));
  ff.stdin.on('error', () => { /* ffmpeg exited; handled on close */ });
  return ff;
}

// Now-playing name: "TEXTURES · 8 DEC · Show title" (user's choice, 2026-12-08). Never shows a sign-in email.
// A title that already starts with "Textures" or is just the date isn't repeated.
const showDate = when => new Date(when || Date.now()).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi'}).toUpperCase();
const stationTitle = (title, when) => {
  const date = showDate(when);
  let t = String(title || '').trim().replace(/^textures\b[\s·:|–-]*/i, '').trim();
  if (t.toUpperCase() === date) t = '';
  return ['TEXTURES', date, t].filter(Boolean).join(' · ');
};
// Sent through Icecast's metadata command, with the source login from ICECAST_URL.
// The mount only exists once ffmpeg has connected, so it retries for a few seconds.
const nowPlayingText = (title, when) => stationTitle(title, when);
async function icecastMetadata(mount, text) {
  if (OUTPUT_FILE || !ICECAST_URL) return false;
  try {
    const u = new URL(ICECAST_URL.replace(/^icecast:/, 'http:'));
    const auth = 'Basic ' + Buffer.from(`${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`).toString('base64');
    const q = new URLSearchParams({mount: mount || u.pathname, mode: 'updinfo', song: text, charset: 'UTF-8'});
    return (await fetch(`http://${u.host}/admin/metadata?${q}`, {headers: {Authorization: auth}})).ok;
  } catch { return false; }
}
async function setNowPlaying(text, mine) {
  for (let i = 0; i < 15 && current === mine; i++) {
    await new Promise(r => setTimeout(r, 1000));
    if (await icecastMetadata('', text)) { log(`now playing: ${text}`); return true; }
  }
  if (current === mine) log('could not set the now-playing text');
  return false;
}

// Stop an encoder and wait for it; an encoder that has already exited reports its exit code straight away.
function stopEncoder(ff) {
  if (ff.exitCode !== null || ff.signalCode) return Promise.resolve(ff.exitCode ?? -1);
  ff.stdin.end();
  return new Promise(resolve => {
    const t = setTimeout(() => { ff.kill('SIGKILL'); resolve(-1); }, 15_000);
    ff.on('close', c => { clearTimeout(t); resolve(c); });
  });
}
// A show that reconnected was recorded in parts; MP3 frames join end to end into the first part's file.
function joinParts(b) {
  const extra = (b.parts || []).slice(1).filter(f => fs.existsSync(f));
  if (!extra.length) return;
  try {
    const buf = Buffer.alloc(1 << 20);   // copy in 1 MB pieces: parts of a long show are hundreds of MB
    const out = fs.openSync(b.recordPath, 'a');
    try {
      for (const f of extra) {
        const inp = fs.openSync(f, 'r');
        try { let n; while ((n = fs.readSync(inp, buf, 0, buf.length, null)) > 0) fs.writeSync(out, buf, 0, n); } finally { fs.closeSync(inp); }
        fs.rmSync(f, {force: true});
      }
    } finally { fs.closeSync(out); }
    log(`recording joined from ${extra.length + 1} parts`);
  } catch (e) { log('could not join recording parts:', e.message); }
}
// The browser's connection dropped: end this encoder (listeners fall back to the standby loop) but keep the show.
function hold(mine, why) {
  if (current !== mine || mine.held) return;
  if (!RESUME_MS) return finish(why);
  mine.held = {since: Date.now(), timer: setTimeout(() => { if (current === mine) { log('no reconnection in time'); finish('lost'); } }, RESUME_MS)};
  mine.socket = null;
  lastRelayEnd = Date.now();
  stopEncoder(mine.ffmpeg);
  log(`connection lost (${why}); holding the show for ${Math.round(RESUME_MS / 1000)} s`);
  refresh();
}

async function finish(reason) {
  const b = current;
  if (!b) return;
  current = null;
  lastRelayEnd = Date.now();
  refresh();
  log(`broadcast ended (${reason}) by ${b.user.email}`);
  log(`broadcast stats: peak ${b.stats.peak}, average ${average(b.stats)} listeners`);
  clearTimeout(b.held?.timer);
  const code = b.held ? null : await stopEncoder(b.ffmpeg);
  log(`encoder closed (${code ?? 'already stopped'})`);
  if (b.socket && b.socket.readyState === 1) b.socket.close(1000, reason === 'stopped' ? 'An admin ended the broadcast' : 'Broadcast ended');
  joinParts(b);
  await db('station?id=eq.1', {method: 'PATCH', body: {live: false}, prefer: 'return=minimal'}).catch(e => log(e.message));

  // Keep the recording: upload to R2 and add it as a draft mix for staff to check and publish.
  let recordingUrl = '';
  let mixId = null;
  const size = fs.existsSync(b.recordPath) ? fs.statSync(b.recordPath).size : 0;
  if (size > 0 && env.R2_BUCKET) {
    try {
      const key = `recordings/${path.basename(b.recordPath)}`;
      await uploadAndRemove({key, file: b.recordPath, contentType: 'audio/mpeg'});   // server copy deleted once R2 has it
      log(`recording uploaded (${Math.round(size / 1048576)} MB); server copy deleted`);
      recordingUrl = env.R2_PUBLIC_BASE ? `${env.R2_PUBLIC_BASE.replace(/\/$/, '')}/${key}` : key;
      const minutes = Math.max(1, Math.round((Date.now() - b.since) / 60000));
      const mix = await db('mixes', {method: 'POST', prefer: 'return=representation', body: [{title: b.title || 'Tuesday session', artist: b.user.name || '', mix_date: new Date(b.since).toISOString().slice(0, 10), duration: minutes >= 60 ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min` : `${minutes} min`, audio_url: recordingUrl, published: false}]});
      mixId = mix?.[0]?.id || null;
      log(`recording uploaded: ${recordingUrl}`);
    } catch (e) { log('recording upload failed; kept on disk:', b.recordPath, e.message); }
  }
  if (b.broadcastId) {
    await db(`broadcasts?id=eq.${b.broadcastId}`, {method: 'PATCH', prefer: 'return=minimal', body: {ended_at: new Date().toISOString(), status: reason === 'stopped' ? 'stopped' : (code === 0 || code === null) ? 'ended' : 'failed', recording_url: recordingUrl, mix_id: mixId, peak_listeners: b.stats.peak, avg_listeners: average(b.stats)}}).catch(e => log(e.message));
  }
}

// ---------------------------------------------------------------------------
// HTTP: status, stop, health. CORS limited to the site's own addresses when ALLOWED_ORIGINS is set.
function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && (!ALLOWED_ORIGINS.length || ALLOWED_ORIGINS.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
}
const json = (res, code, body) => { res.writeHead(code, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}); res.end(JSON.stringify(body)); };

// ---------------------------------------------------------------------------
// On-air snapshot. Every POLL_MS the relay asks Icecast once; /status serves the result to everyone.
// Listeners = /live + /lite, minus the data-saver encoder, which listens to /live itself. The hidden /standby
// mount isn't listed by Icecast, so people waiting on standby aren't counted as listening to a show.
let sources = [];
let snapshot = {live: false, source: null, since: null, title: '', dj: '', listeners: 0};
let etag = '';
let lastRelayEnd = 0;
let buttSeen = 0;
const mountOf = x => { try { return new URL(x.listenurl).pathname; } catch { return ''; } };

// Off air, the site credits the music on the standby loop (set in the editor's Station tab).
function offAir() {
  const sb = media?.standby?.();
  return sb && (sb.title || sb.artist) ? {offair: {title: sb.title, artist: sb.artist, album: sb.album, link: sb.link}} : {};
}
function refresh() {
  const live = sources.find(x => mountOf(x) === '/live');
  const lite = sources.find(x => mountOf(x) === '/lite');
  const count = live ? Math.max(0, (live.listeners || 0) - (lite ? 1 : 0) + (lite?.listeners || 0)) : 0;
  const show = current || external;
  snapshot = show
    ? {live: true, source: current ? 'browser' : 'butt', since: new Date(show.since).toISOString(), title: stationTitle(show.title, show.since), dj: current?.user.name || '', listeners: count, ...(current?.held ? {reconnecting: true} : {})}
    : {live: false, source: null, since: null, title: '', dj: '', listeners: 0, ...offAir()};
  etag = `"${crypto.createHash('sha1').update(JSON.stringify(snapshot)).digest('base64url').slice(0, 16)}"`;
  return {live, lite, count};
}

async function poll() {
  if (ICECAST_STATUS_URL) {
    try {
      const s = (await (await fetch(ICECAST_STATUS_URL)).json()).icestats?.source;
      // Icecast keeps a mount's old stats for a while after its source leaves; only entries with a running
      // stream (stream_start) are really on air.
      sources = (Array.isArray(s) ? s : s ? [s] : []).filter(x => x.stream_start || x.stream_start_iso8601);
    } catch { sources = []; }
  }
  const {live, count} = refresh();

  // A show on /live that isn't ours is BUTT (seen twice in a row, and not just our own show still closing).
  if (live && !current && !external && Date.now() - lastRelayEnd > BUTT_GRACE_MS) {
    if (++buttSeen >= 2) {
      external = {title: live.title || '', since: Date.now(), broadcastId: null, stats: newStats()};
      const mine = external;
      log(`BUTT broadcast noticed${mine.title ? ` — ${mine.title}` : ''}`);
      db('broadcasts', {method: 'POST', prefer: 'return=representation', body: [{title: mine.title, source: 'butt'}]})
        .then(r => { mine.broadcastId = r?.[0]?.id || null; }).catch(e => log(e.message));
    }
  } else if (!live) buttSeen = 0;
  if (external && live && live.title) external.title = live.title;
  if (external && (!live || current)) {
    const b = external;
    external = null;
    log(`BUTT broadcast ended; broadcast stats: peak ${b.stats.peak}, average ${average(b.stats)} listeners`);
    if (b.broadcastId) {
      db(`broadcasts?id=eq.${b.broadcastId}`, {method: 'PATCH', prefer: 'return=minimal', body: {ended_at: new Date().toISOString(), status: 'ended', title: b.title, peak_listeners: b.stats.peak, avg_listeners: average(b.stats)}}).catch(e => log(e.message));
    }
  }

  // Listener numbers for the show on air.
  const show = current || external;
  if (show && live) { show.stats.n++; show.stats.sum += count; show.stats.peak = Math.max(show.stats.peak, count); notePeak(count); }
  refresh();
  // Not done: copying the now-playing text to /lite. Icecast 2.4.4 then held /live's old source for its 10 s
  // timeout after a show ended (blocking the next show and dropping data-saver listeners). /lite players show
  // "Textures (data saver)"; the website shows the title from /status for both streams.
}
// The editor's Overview: the most listeners seen in each hour on air (Nairobi time; migration 008). Written only when
// an hour starts or its peak rises, so a show costs a handful of requests. (Off-air listeners sit on the hidden
// /standby mount, which Icecast's public status doesn't report.)
let hourPeak = {hour: '', max: -1};
function notePeak(n) {
  const hour = new Date().toLocaleString('en-CA', {timeZone: 'Africa/Nairobi', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit'});
  if (hour !== hourPeak.hour) hourPeak = {hour, max: -1};
  if (n <= hourPeak.max) return;
  hourPeak.max = n;
  db('rpc/listener_peak', {method: 'POST', prefer: 'return=minimal', body: {p_count: n}}).catch(e => log(e.message));
}
let polling = false;
const tick = async () => { if (polling) return; polling = true; try { await poll(); } catch (e) { log('poll failed:', e.message); } polling = false; };

media = mediaTools({env, identify, db, putObject, log, json, recordDir: RECORD_DIR, ffmpeg: FFMPEG, ffprobe: env.FFPROBE || 'ffprobe',
  isOnAir: () => !!current || !!external || snapshot.live, onStandby: () => refresh()});

const server = http.createServer(async (req, res) => {
  cors(req, res);
  const url = new URL(req.url, 'http://relay');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, {ok: true, mode: dev ? 'local' : 'supabase'});
  if (req.method === 'GET' && url.pathname === '/status') {
    const headers = {'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.max(1, Math.round(POLL_MS / 1000))}`, ETag: etag};
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    res.writeHead(200, headers);
    return res.end(JSON.stringify(snapshot));
  }
  if (req.method === 'POST' && url.pathname === '/stop') {
    const who = await identify((req.headers.authorization || '').replace(/^Bearer\s+/i, '')).catch(() => null);
    if (!who || who.role !== 'admin') return json(res, 403, {error: 'Only an admin can end someone else’s broadcast.'});
    if (!current) return json(res, 200, {live: false});
    await finish('stopped');
    return json(res, 200, {live: false, stopped: true});
  }
  try { if (await media(req, res, url)) return; } catch (e) { log('media:', e.message); if (!res.headersSent) return json(res, 500, {error: 'Something went wrong.'}); }
  json(res, 404, {error: 'Not found'});
});

// ---------------------------------------------------------------------------
// WebSocket: the Go live connection. First the sign-in check, then one broadcaster at a time.
const wss = new WebSocketServer({noServer: true, maxPayload: 1024 * 1024});
server.on('upgrade', async (req, socket, head) => {
  const url = new URL(req.url, 'http://relay');
  const origin = req.headers.origin;
  if (url.pathname !== '/live' || (ALLOWED_ORIGINS.length && origin && !ALLOWED_ORIGINS.includes(origin))) { socket.destroy(); return; }
  // The token comes in the Sec-WebSocket-Protocol header ("textures, <token>") so it stays out of URLs and logs.
  const offered = String(req.headers['sec-websocket-protocol'] || '').split(',').map(s => s.trim());
  const token = offered[0] === 'textures' ? offered[1] || '' : '';
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req, token, url));
});
wss.on('connection', async (ws, req, token, url) => {
  const refuse = (code, reason) => { ws.close(code, reason); };
  let who = null;
  try { who = await identify(token); } catch (e) { log('identify failed:', e.message); }
  if (!who) return refuse(4401, 'Please sign in again.');
  if (!mayBroadcast(who)) return refuse(4403, 'Your account can’t go live. Ask an admin for the broadcaster role.');
  if (!ICECAST_URL && !OUTPUT_FILE) return refuse(4503, 'The radio server isn’t set up yet.');
  // Reconnecting after a drop: the same person carries on with the held show.
  // The laptop often notices a drop before the server does: a reconnection from the same person takes over.
  if (current && !current.held && current.user.id === who.id && url.searchParams.get('resume') === '1') hold(current, 'replaced by a reconnection');
  if (current?.held && current.user.id === who.id) return resume(current, ws);
  if (current?.held) return refuse(4409, `${current.user.name || 'Someone'}’s show is reconnecting.`);
  if (current) return refuse(4409, `${current.user.name || 'Someone'} is live right now.`);
  if (external) return refuse(4409, `A show is live from BUTT right now${external.title ? ` (${external.title})` : ''}.`);

  const since = Date.now();
  const title = (url.searchParams.get('title') || '').slice(0, 120);
  const recordPath = path.join(RECORD_DIR, `textures-${new Date(since).toISOString().replace(/[:.]/g, '-')}.mp3`);
  current = {user: who, title, since, socket: null, recordPath, parts: [], ffmpeg: null, broadcastId: null, stats: newStats(), held: null};
  const mine = current;
  log(`broadcast started by ${who.email}${title ? ` — ${title}` : ''}`);
  db('station?id=eq.1', {method: 'PATCH', body: {live: true}, prefer: 'return=minimal'}).catch(e => log(e.message));
  db('broadcasts', {method: 'POST', prefer: 'return=representation', body: [{started_by: who.id, title, source: 'browser'}]}).then(r => { mine.broadcastId = r?.[0]?.id || null; }).catch(e => log(e.message));
  attach(mine, ws, recordPath);
});

// Give a show a (new) browser connection and encoder. The first part records to recordPath, later parts beside it.
function attach(mine, ws, partPath) {
  mine.parts.push(partPath);
  mine.socket = ws;
  mine.held = null;
  const ff = startEncoder(partPath, mine.title);
  mine.ffmpeg = ff;
  const startedAt = Date.now();
  refresh();
  setNowPlaying(nowPlayingText(mine.title, mine.since), mine);
  ff.on('close', code => {
    if (current !== mine || mine.ffmpeg !== ff || mine.held) return;
    log(`encoder stopped (${code})`);
    // Right after a reconnect the stream server may still be releasing the old connection: hold and let Go live retry.
    if (Date.now() - startedAt < 15_000 && mine.parts.length > 1) { if (ws.readyState === 1) ws.send(JSON.stringify({type: 'retry'})); hold(mine, 'encoder'); ws.close(4000, 'Retrying'); return; }
    finish('encoder');
  });
  ws.send(JSON.stringify({type: 'live', since: new Date(mine.since).toISOString(), resumed: mine.parts.length > 1}));

  let queued = 0;
  ws.on('message', (data, isBinary) => {
    if (current !== mine || mine.socket !== ws) return;
    if (!isBinary) { if (String(data) === 'end') finish('ended'); return; }
    // If ffmpeg can't keep up, buffer a little; past the limit the broadcast ends instead of eating memory.
    queued += data.length;
    const ok = ff.stdin.write(data, () => { queued -= data.length; });
    if (!ok && queued > MAX_BUFFER_BYTES) { log('encoder backlog too large; ending'); finish('backlog'); }
  });
  // Heartbeat: a connection that stops answering for ~30 s counts as dropped (instead of waiting for TCP to notice).
  let alive = true;
  ws.on('pong', () => { alive = true; });
  const beat = setInterval(() => {
    if (ws.readyState !== 1) return clearInterval(beat);
    if (!alive) { log('browser stopped answering'); clearInterval(beat); return ws.terminate(); }
    alive = false;
    try { ws.ping(); } catch { /* closing */ }
  }, 15_000);
  ws.on('close', (code, reason) => {
    clearInterval(beat);
    if (current !== mine || mine.socket !== ws) return;
    hold(mine, `browser closed ${code}${reason?.length ? ` ${String(reason).slice(0, 60)}` : ''}`);
  });
}
function resume(mine, ws) {
  const away = Math.round((Date.now() - mine.held.since) / 1000);
  clearTimeout(mine.held.timer);
  const base = mine.recordPath.replace(/\.mp3$/, '');
  log(`reconnected after ${away} s; carrying on`);
  attach(mine, ws, `${base}-part${mine.parts.length + 1}.mp3`);
}

tick();
setInterval(tick, POLL_MS).unref();
// Startup self-check: says in the log whether Supabase and R2 accept the keys, without printing them.
async function selfCheck() {
  if (dev) return;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id&limit=1`, {headers: serviceHeaders()});
    log(r.ok ? 'check: Supabase key accepted' : `check: Supabase key REJECTED (${r.status}); Go live sign-in and show history won't work`);
  } catch (e) { log(`check: Supabase unreachable (${e.message})`); }
  if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) return log('check: R2 keys not set; recordings stay on the server');
  try {
    fs.mkdirSync(RECORD_DIR, {recursive: true});
    const f = path.join(RECORD_DIR, '.r2-check.txt');
    fs.writeFileSync(f, `relay check ${new Date().toISOString()}\n`);
    await putObject({key: 'checks/relay-check.txt', file: f, contentType: 'text/plain'});   // one tiny file, overwritten each start
    fs.rmSync(f, {force: true});
    log('check: R2 keys accepted (test upload worked)');
  } catch (e) { log(`check: R2 upload REJECTED (${String(e.message).slice(0, 120)}); recordings stay on the server`); }
}
server.listen(PORT, HOST, () => { selfCheck(); log(`relay listening on ${HOST}:${PORT} (${dev ? 'local mode' : 'supabase'}; ${OUTPUT_FILE ? `writing ${OUTPUT_FILE}` : ICECAST_URL ? 'to Icecast' : 'no output'})`); });
process.on('SIGTERM', async () => { await finish('server stopping'); process.exit(0); });
