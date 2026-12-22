// Textures relay: staff media tools, used by the editor.
//
//   POST /upload?name=<file name>      body: the audio file. Staff only. MP3 is kept as it is; WAV, AIFF, FLAC, M4A,
//                                      OGG are converted to MP3 (256 kbps) so every phone can play them. The file
//                                      goes to R2 under uploads/ and the answer is {url, seconds, duration}.
//   POST /stitch                       JSON {broadcasts: [id, …] in order, crossfade: 0–10 s, title, artist,
//                                      artistIds, date, removeDrafts}. Staff only, never while someone is on air.
//                                      Joins the recordings of those broadcasts (straight join, or a crossfade at each
//                                      join), uploads one MP3 and adds it as a draft mix. Answers {job} at once.
//   POST /mono                         JSON {url}: staff, never while on air. Makes a mono copy (left and right
//                                      mixed evenly, or only the side with sound when the other is silent; 128 kbps,
//                                      less data for listeners; job.side says which) of audio already in
//                                      Textures storage and answers {job}. The editor puts the new address in the
//                                      form; nothing changes on the site until staff save.
//   GET  /stitch/<job>                 {state: working|done|failed, progress 0–1, mixId, url, duration, error}
//                                      (also for /mono jobs)
//   GET  /standby                      the off-air rotation {shuffle, tracks: [{id, title, artist, album, link, url,
//                                      seconds}], now: the track playing}. Public (no files or paths).
//   POST /standby/tracks               staff: JSON {url, title, artist, album, link}: add a track (from Textures storage)
//   POST /standby                      staff: JSON {shuffle, tracks: [{id, title, artist, album, link}]}: new order,
//                                      credits and shuffle; tracks left out are removed. standby.sh follows within
//                                      seconds, with no restart and no break in the stream.
//
// Everything heavy runs under `nice`, one job at a time, so a running stream always comes first.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {loadPlaylist, savePlaylist, nowPlaying} from './standby-store.mjs';
import {bucketUsage} from './r2.mjs';

const AUDIO_EXT = /\.(mp3|wav|aiff?|flac|m4a|mp4|aac|ogg|oga|opus)$/i;

export function mediaTools({env, identify, db, putObject, isOnAir, log, json, recordDir, ffmpeg = 'ffmpeg', ffprobe = 'ffprobe', onStandby = () => {}, r2Usage = bucketUsage, fetchFn = fetch}) {
  const dev = !env.SUPABASE_URL;
  const maxUpload = Number(env.MAX_UPLOAD_MB || 800) * 1024 * 1024;
  const work = path.join(recordDir, 'work');
  fs.mkdirSync(work, {recursive: true});
  const jobs = new Map();
  const standbyDir = env.STANDBY_DIR || path.join(path.dirname(recordDir), 'standby');
  const standbyNow = env.STANDBY_NOW || '/run/textures-standby/now.txt';
  let busy = false;

  const publicUrl = key => (env.R2_PUBLIC_BASE ? `${env.R2_PUBLIC_BASE.replace(/\/$/, '')}/${key}` : key);
  // Store a finished file: R2 when configured; otherwise (local development, tests) keep it in recordings/media.
  async function store(file, key) {
    if (env.R2_BUCKET) { await putObject({key, file, contentType: 'audio/mpeg'}); return publicUrl(key); }
    const dest = path.join(recordDir, 'media', key);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.copyFileSync(file, dest);
    return `local:${key}`;
  }
  const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'audio';
  const pretty = sec => { const m = Math.max(1, Math.round(sec / 60)); return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`; };
  // stderr: resolve with what ffmpeg printed there (its filter reports) instead of stdout.
  function run(cmd, args, onLine, stderr = false) {
    return new Promise((resolve, reject) => {
      const p = spawn('nice', ['-n', '15', cmd, ...args], {stdio: ['ignore', 'pipe', 'pipe']});
      let err = '', out = '', all = '';
      p.stdout.on('data', d => { out += d; if (onLine) for (const l of String(d).split('\n')) onLine(l); });
      p.stderr.on('data', d => { err = (err + d).slice(-2000); if (stderr) all += d; });
      p.on('error', reject);
      p.on('close', c => (c === 0 ? resolve(stderr ? all : out) : reject(new Error(`${cmd} failed (${c}): ${err.trim().split('\n').pop()}`))));
    });
  }
  const seconds = async file => Number((await run(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])).trim()) || 0;
  async function staff(req) {
    const who = await identify((req.headers.authorization || '').replace(/^Bearer\s+/i, '')).catch(() => null);
    return who && who.role ? who : null;
  }
  const readJson = req => new Promise((resolve, reject) => {
    let b = '';
    req.on('data', d => { b += d; if (b.length > 64 * 1024) { reject(new Error('Too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { reject(new Error('Not JSON')); } });
    req.on('error', reject);
  });

  // ---------------------------------------------------------------- upload
  async function upload(req, res, url) {
    const who = await staff(req);
    if (!who) return json(res, 403, {error: 'Sign in with a staff account to upload audio.'});
    const name = url.searchParams.get('name') || 'audio.mp3';
    if (!AUDIO_EXT.test(name)) return json(res, 415, {error: 'Use an audio file: MP3, WAV, AIFF, FLAC, M4A or OGG.'});
    const length = Number(req.headers['content-length'] || 0);
    if (length > maxUpload) return json(res, 413, {error: `Files must be under ${Math.round(maxUpload / 1048576)} MB.`});
    const id = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const raw = path.join(work, `${id}-in${path.extname(name).toLowerCase()}`);
    const mp3 = path.join(work, `${id}.mp3`);
    try {
      await new Promise((resolve, reject) => {
        let got = 0;
        const out = fs.createWriteStream(raw);
        req.on('data', d => { got += d.length; if (got > maxUpload) { req.destroy(); out.destroy(); reject(new Error('Too large')); } });
        req.pipe(out);
        out.on('finish', resolve);
        out.on('error', reject);
        req.on('error', reject);
      });
      // Is it really audio? ffprobe must find an audio stream.
      const probe = await run(ffprobe, ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', raw]).catch(() => '');
      const codec = probe.trim().split('\n')[0];
      if (!codec) throw Object.assign(new Error('That file has no audio we can read.'), {status: 415});
      if (codec === 'mp3') fs.renameSync(raw, mp3);
      else await run(ffmpeg, ['-v', 'error', '-y', '-i', raw, '-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', '256k', '-ar', '44100', mp3]);
      const sec = await seconds(mp3);
      const key = `uploads/${new Date().toISOString().slice(0, 10)}-${slug(name.replace(AUDIO_EXT, ''))}-${id.slice(-8)}.mp3`;
      const stored = await store(mp3, key);
      log(`upload by ${who.email}: ${key} (${pretty(sec)})`);
      json(res, 200, {url: stored, seconds: Math.round(sec), duration: pretty(sec)});
    } catch (e) {
      log('upload failed:', e.message);
      if (!res.headersSent) json(res, e.status || 500, {error: e.status ? e.message : 'The upload didn’t go through. Try again.'});
    } finally {
      for (const f of [raw, mp3]) fs.rmSync(f, {force: true});
    }
  }

  // ---------------------------------------------------------------- stitch
  async function fetchSource(id) {
    if (dev) return {file: path.join(recordDir, path.basename(String(id))), temp: false};
    const rows = await db(`broadcasts?select=id,recording_url,mix_id&id=eq.${encodeURIComponent(id)}`);
    const rec = rows?.[0];
    if (!rec?.recording_url) throw new Error('One of the recordings is missing.');
    const local = path.join(recordDir, path.basename(new URL(rec.recording_url).pathname));
    if (fs.existsSync(local)) return {file: local, temp: false, row: rec};
    if (!env.R2_PUBLIC_BASE || !rec.recording_url.startsWith(env.R2_PUBLIC_BASE)) throw new Error('A recording isn’t in Textures storage.');
    const tmp = path.join(work, `${crypto.randomBytes(6).toString('hex')}.mp3`);
    const r = await fetch(rec.recording_url);
    if (!r.ok) throw new Error(`A recording couldn’t be fetched (${r.status}).`);
    await fs.promises.writeFile(tmp, Buffer.from(await r.arrayBuffer()));
    return {file: tmp, temp: true, row: rec};
  }

  async function stitchJob(job, opts, who) {
    const sources = [];
    try {
      // The same recording can sit on several broadcasts (after a merge): use each file once.
      const seen = new Set();
      for (const id of opts.broadcasts) {
        const s = await fetchSource(id);
        if (seen.has(s.file)) continue;
        seen.add(s.file);
        if (!fs.existsSync(s.file)) throw new Error('One of the recordings is missing.');
        s.seconds = await seconds(s.file);
        sources.push(s);
      }
      if (!sources.length) throw new Error('No recordings to join.');
      const fade = sources.length > 1 ? Math.max(0, Math.min(10, Number(opts.crossfade) || 0)) : 0;
      const total = sources.reduce((a, s) => a + s.seconds, 0) - fade * (sources.length - 1);
      const out = path.join(work, `${job.id}.mp3`);
      const progress = l => { const m = /^out_time_us=(\d+)/.exec(l); if (m && total) job.progress = Math.min(0.97, Number(m[1]) / 1e6 / total); };
      if (sources.length === 1) fs.copyFileSync(sources[0].file, out);
      else if (!fade) {
        // Straight join: the recordings are all the same MP3 format, so no re-encoding (fast, no quality loss).
        const list = path.join(work, `${job.id}.txt`);
        fs.writeFileSync(list, sources.map(s => `file '${s.file.replace(/'/g, "'\\''")}'`).join('\n'));
        try { await run(ffmpeg, ['-v', 'error', '-y', '-progress', 'pipe:1', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', out], progress); }
        finally { fs.rmSync(list, {force: true}); }
      } else {
        const inputs = sources.flatMap(s => ['-i', s.file]);
        let chain = '', last = '[0:a]';
        for (let i = 1; i < sources.length; i++) {
          const next = i === sources.length - 1 ? '[out]' : `[x${i}]`;
          chain += `${last}[${i}:a]acrossfade=d=${fade}:c1=tri:c2=tri${next};`;
          last = next;
        }
        await run(ffmpeg, ['-v', 'error', '-y', '-progress', 'pipe:1', ...inputs, '-filter_complex', chain.replace(/;$/, ''), '-map', '[out]',
          '-c:a', 'libmp3lame', '-b:a', `${Number(env.RECORD_KBPS || 192)}k`, '-ar', '44100', '-ac', '2', out], progress);
      }
      const sec = await seconds(out);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(opts.date || '') ? opts.date : new Date().toISOString().slice(0, 10);
      const key = `recordings/textures-${date}-joined-${job.id.slice(-6)}.mp3`;
      job.url = await store(out, key);
      fs.rmSync(out, {force: true});
      job.duration = pretty(sec);
      const ids = (Array.isArray(opts.artistIds) ? opts.artistIds : []).map(String).filter(x => /^[\w-]{1,64}$/.test(x)).slice(0, 20);
      const mix = await db('mixes', {method: 'POST', prefer: 'return=representation', body: [{title: String(opts.title || `Textures ${date}`).slice(0, 200), artist: String(opts.artist || '').slice(0, 200), mix_date: date, duration: job.duration, audio_url: job.url, published: false, kind: 'mix', artist_ids: ids}]});
      job.mixId = mix?.[0]?.id || null;
      if (job.mixId) {
        // The night's broadcasts now point at the joined mix; their separate drafts can go (never a published mix).
        const old = sources.map(s => s.row?.mix_id).filter(Boolean);
        for (const id of opts.broadcasts) await db(`broadcasts?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', prefer: 'return=minimal', body: {mix_id: job.mixId}}).catch(e => log(e.message));
        if (opts.removeDrafts && old.length) await db(`mixes?published=eq.false&id=in.(${old.map(encodeURIComponent).join(',')})`, {method: 'DELETE', prefer: 'return=minimal'}).catch(e => log(e.message));
      }
      job.progress = 1;
      job.state = 'done';
      log(`joined ${sources.length} recordings for ${who.email}${fade ? ` with ${fade} s crossfades` : ''}: ${job.url}`);
    } catch (e) {
      job.state = 'failed';
      job.error = e.message;
      log('join failed:', e.message);
    } finally {
      for (const s of sources) if (s.temp) fs.rmSync(s.file, {force: true});
      busy = false;
    }
  }

  async function stitch(req, res) {
    const who = await staff(req);
    if (!who) return json(res, 403, {error: 'Sign in with a staff account to join recordings.'});
    let opts;
    try { opts = await readJson(req); } catch { return json(res, 400, {error: 'Bad request.'}); }
    if (!Array.isArray(opts.broadcasts) || !opts.broadcasts.length || opts.broadcasts.length > 12) return json(res, 400, {error: 'Choose between 1 and 12 recordings.'});
    if (isOnAir()) return json(res, 409, {error: 'Someone is on air. Join recordings after the show, so the stream gets the whole server.'});
    if (busy) return json(res, 409, {error: 'Another join is still running. Try again in a few minutes.'});
    busy = true;
    const job = {id: `${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`, state: 'working', progress: 0, by: who.id};
    jobs.set(job.id, job);
    setTimeout(() => jobs.delete(job.id), 6 * 3600_000).unref?.();
    stitchJob(job, opts, who);
    json(res, 202, {job: job.id});
  }

  // ---------------------------------------------------------------- mono
  async function monoJob(job, src, who) {
    const tmp = path.join(work, `${job.id}-in.mp3`), out = path.join(work, `${job.id}.mp3`);
    try {
      if (src.startsWith('local:') && dev) fs.copyFileSync(path.join(recordDir, 'media', src.slice(6).replace(/\.\./g, '')), tmp);
      else {
        const local = path.join(recordDir, path.basename(new URL(src).pathname));
        if (fs.existsSync(local) && src.includes('/recordings/')) fs.copyFileSync(local, tmp);
        else {
          const r = await fetch(src);
          if (!r.ok) throw new Error(`The audio couldn’t be fetched (${r.status}).`);
          await fs.promises.writeFile(tmp, Buffer.from(await r.arrayBuffer()));
        }
      }
      const ch = Number((await run(ffprobe, ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', tmp]).catch(() => '')).trim());
      if (!ch) throw new Error('That file has no audio we can read.');
      if (ch === 1) throw new Error('This audio is already mono.');
      const total = await seconds(tmp);
      // A recording with one silent side (a mixer in one input, as on 8 Dec 2026) keeps the side with sound at full
      // level; otherwise left and right are mixed evenly. Five short samples across the file decide.
      const level = [0, 0];
      for (let i = 0; i < 5; i++) {
        const out = await run(ffmpeg, ['-hide_banner', '-nostats', '-ss', String(Math.max(0, total * (i + 0.5) / 5 - 10)), '-t', '20', '-i', tmp, '-map', '0:a:0',
          '-af', 'astats=measure_overall=none:measure_perchannel=RMS_level', '-f', 'null', '-'], null, true).catch(() => '');
        const rms = [...out.matchAll(/RMS level dB: (-?[\d.]+|-inf)/g)].map(m => (m[1] === '-inf' ? -200 : Number(m[1])));
        if (rms.length >= 2) for (const c of [0, 1]) level[c] = Math.max(level[c] || -200, rms[c]);
      }
      const silent = c => level[c] < -70, loud = c => level[c] > -60;
      const side = silent(1) && loud(0) ? 0 : silent(0) && loud(1) ? 1 : -1;
      job.side = side < 0 ? 'both' : side ? 'right' : 'left';
      const progress = l => { const m = /^out_time_us=(\d+)/.exec(l); if (m && total) job.progress = Math.min(0.97, Number(m[1]) / 1e6 / total); };
      await run(ffmpeg, ['-v', 'error', '-y', '-progress', 'pipe:1', '-i', tmp, '-map', '0:a:0', '-af', side < 0 ? 'pan=mono|c0=0.5*c0+0.5*c1' : `pan=mono|c0=c${side}`,
        '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', out], progress);
      const sec = await seconds(out);
      const base = path.basename(src.startsWith('local:') ? src.slice(6) : new URL(src).pathname).replace(/\.[^.]+$/, '').replace(/-mono(-\w+)?$/, '');
      const folder = src.includes('/recordings/') ? 'recordings' : 'uploads';
      job.url = await store(out, `${folder}/${slug(base)}-mono-${job.id.slice(-4)}.mp3`);
      job.duration = pretty(sec);
      job.progress = 1;
      job.state = 'done';
      log(`mono copy for ${who.email} (${job.side === 'both' ? 'left and right mixed' : `${job.side} side only; the other was silent`}): ${job.url}`);
    } catch (e) {
      job.state = 'failed';
      job.error = e.message;
      log('mono failed:', e.message);
    } finally {
      for (const f of [tmp, out]) fs.rmSync(f, {force: true});
      busy = false;
    }
  }
  async function mono(req, res) {
    const who = await staff(req);
    if (!who) return json(res, 403, {error: 'Sign in with a staff account to change audio.'});
    let o;
    try { o = await readJson(req); } catch { return json(res, 400, {error: 'Bad request.'}); }
    const src = String(o.url || '').slice(0, 600);
    const ours = (dev && src.startsWith('local:')) || (env.R2_PUBLIC_BASE && src.startsWith(env.R2_PUBLIC_BASE.replace(/\/$/, '') + '/'));
    if (!ours) return json(res, 400, {error: 'Only audio stored with Textures can be made mono. Upload it first.'});
    if (isOnAir()) return json(res, 409, {error: 'Someone is on air. Do this after the show, so the stream gets the whole server.'});
    if (busy) return json(res, 409, {error: 'Another audio job is still running. Try again in a few minutes.'});
    busy = true;
    const job = {id: `${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`, state: 'working', progress: 0, by: who.id};
    jobs.set(job.id, job);
    setTimeout(() => jobs.delete(job.id), 6 * 3600_000).unref?.();
    monoJob(job, src, who);
    json(res, 202, {job: job.id});
  }

  // ---------------------------------------------------------------- off-air music
  const clean = (v, n = 200) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
  const linkOk = v => { try { const l = new URL(String(v || '')); return ['https:', 'http:'].includes(l.protocol) ? l.href.slice(0, 600) : ''; } catch { return ''; } };
  const tidy = t => ({title: clean(t.title), artist: clean(t.artist), album: clean(t.album), link: linkOk(t.link)});
  const publicStandby = () => {
    const pl = loadPlaylist(standbyDir);
    return {shuffle: pl.shuffle, tracks: pl.tracks.map(({id, title, artist, album, link, url, seconds: sec}) => ({id, title, artist, album, link, url, seconds: sec})), now: nowPlaying(standbyDir, standbyNow), updated: pl.updated};
  };
  async function addTrack(req, res) {
    const who = await staff(req);
    if (!who) return json(res, 403, {error: 'Sign in with a staff account to change the off-air music.'});
    let o;
    try { o = await readJson(req); } catch { return json(res, 400, {error: 'Bad request.'}); }
    const src = clean(o.url, 600);
    const id = `t${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`;
    fs.mkdirSync(standbyDir, {recursive: true});
    const file = `${id}.mp3`, dest = path.join(standbyDir, file), tmp = `${dest}.new`;
    try {
      if (src.startsWith('local:') && dev) fs.copyFileSync(path.join(recordDir, 'media', src.slice(6).replace(/\.\./g, '')), tmp);
      else {
        if (!env.R2_PUBLIC_BASE || !src.startsWith(env.R2_PUBLIC_BASE)) return json(res, 400, {error: 'Upload the music first (it has to be in Textures storage).'});
        const r = await fetch(src);
        if (!r.ok) throw new Error(`couldn’t fetch it (${r.status})`);
        await fs.promises.writeFile(tmp, Buffer.from(await r.arrayBuffer()));
      }
      const codec = (await run(ffprobe, ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', tmp]).catch(() => '')).trim();
      if (!codec) throw Object.assign(new Error('That file has no audio we can read.'), {status: 415});
      fs.renameSync(tmp, dest);
      const pl = loadPlaylist(standbyDir);
      pl.tracks.push({id, file, url: src, ...tidy(o), seconds: Math.round(await seconds(dest)), by: who.email});
      savePlaylist(standbyDir, pl);
      log(`off-air track added by ${who.email}: ${o.title || src}`);
      onStandby();
      json(res, 200, publicStandby());
    } catch (e) {
      fs.rmSync(tmp, {force: true});
      log('off-air track failed:', e.message);
      json(res, e.status || 500, {error: e.status ? e.message : 'Couldn’t add that track. Try again.'});
    }
  }
  async function setStandby(req, res) {
    const who = await staff(req);
    if (!who) return json(res, 403, {error: 'Sign in with a staff account to change the off-air music.'});
    let o;
    try { o = await readJson(req); } catch { return json(res, 400, {error: 'Bad request.'}); }
    if (!Array.isArray(o.tracks)) return json(res, 400, {error: 'Bad request.'});
    const pl = loadPlaylist(standbyDir);
    const byId = new Map(pl.tracks.map(t => [t.id, t]));
    const tracks = o.tracks.map(t => byId.has(t?.id) ? {...byId.get(t.id), ...tidy(t)} : null).filter(Boolean);
    savePlaylist(standbyDir, {shuffle: o.shuffle !== false, tracks});
    log(`off-air rotation updated by ${who.email}: ${tracks.length} tracks, ${o.shuffle !== false ? 'shuffled' : 'in order'}`);
    onStandby();
    json(res, 200, publicStandby());
  }

  // ---------------------------------------------------------------- space for uploads (editor Overview)
  // Staff only. Mixes and recordings in R2 (free up to 10 GB, then pay per GB), images in Supabase storage (1 GB on
  // the free plan) and the server's own disk (recordings wait there until they're uploaded). Kept 10 minutes.
  let usageCache = null;
  const supaHeaders = () => { const k = env.SUPABASE_SERVICE_KEY || ''; return k.startsWith('sb_secret_') ? {apikey: k} : {apikey: k, Authorization: `Bearer ${k}`}; };
  async function imagesUsage(prefix = '', depth = 0) {
    let bytes = 0, files = 0;
    for (let offset = 0; offset < 200000; offset += 1000) {
      const r = await fetchFn(`${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/list/images`, {method: 'POST', headers: {...supaHeaders(), 'Content-Type': 'application/json'}, body: JSON.stringify({prefix, limit: 1000, offset})});
      if (!r.ok) throw new Error(`images list failed: ${r.status}`);
      const items = await r.json();
      for (const it of items) {
        if (it.id === null && depth < 3) { const sub = await imagesUsage(`${prefix}${it.name}/`, depth + 1); bytes += sub.bytes; files += sub.files; }
        else if (it.metadata && Number(it.metadata.size) >= 0) { bytes += Number(it.metadata.size) || 0; files += 1; }
      }
      if (items.length < 1000) break;
    }
    return {bytes, files};
  }
  async function storageUsage(req, res, url) {
    if (!(await staff(req))) return json(res, 403, {error: 'Sign in with a staff account.'});
    if (usageCache && Date.now() - usageCache.at < 10 * 60e3 && !url.searchParams.has('fresh')) return json(res, 200, usageCache.data);
    const out = {checked: new Date().toISOString()};
    if (env.R2_BUCKET) {
      try { out.r2 = {...(await r2Usage({env})), freeBytes: Number(env.R2_FREE_GB || 10) * 1e9}; }
      catch (e) { log('storage: R2', e.message); out.r2 = {error: 'Couldn’t read the mixes storage right now.'}; }
    }
    if (env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY) {
      try { out.images = {...(await imagesUsage()), limitBytes: Number(env.IMAGES_LIMIT_GB || 1) * 1e9}; }
      catch (e) { log('storage: images', e.message); out.images = {error: 'Couldn’t read the images storage right now.'}; }
    }
    try { const st = fs.statfsSync(recordDir); out.disk = {free: st.bavail * st.bsize, total: st.blocks * st.bsize}; } catch { /* old Node */ }
    usageCache = {at: Date.now(), data: out};
    json(res, 200, out);
  }

  const handle = async function handle(req, res, url) {
    if (url.pathname === '/storage' && req.method === 'GET') { await storageUsage(req, res, url); return true; }
    if (url.pathname === '/standby' && req.method === 'GET') { json(res, 200, publicStandby()); return true; }
    if (url.pathname === '/standby' && req.method === 'POST') { await setStandby(req, res); return true; }
    if (url.pathname === '/standby/tracks' && req.method === 'POST') { await addTrack(req, res); return true; }
    if (req.method === 'POST' && url.pathname === '/upload') { await upload(req, res, url); return true; }
    if (req.method === 'POST' && url.pathname === '/stitch') { await stitch(req, res); return true; }
    if (req.method === 'POST' && url.pathname === '/mono') { await mono(req, res); return true; }
    const m = /^\/stitch\/([\w-]+)$/.exec(url.pathname);
    if (req.method === 'GET' && m) {
      const job = jobs.get(m[1]);
      if (!job) { json(res, 404, {error: 'That join has finished or expired.'}); return true; }
      const {state, progress, mixId, url: u, duration, error, side} = job;
      json(res, 200, {state, progress: Math.round(progress * 100) / 100, mixId, url: u, duration, error, side});
      return true;
    }
    return false;
  };
  handle.standby = () => nowPlaying(standbyDir, standbyNow);
  return handle;
}
