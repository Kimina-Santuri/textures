// End-to-end relay test: a synthetic tone goes in like a browser would send it; MP3 stream + recording come out.
// Runs the relay in local mode writing to a file (no Icecast, no network accounts, no audio played).
//   node platform/tests/relay.test.mjs
import {spawn, spawnSync, execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {signedPut, signedList, bucketUsage, putObject, uploadAndRemove} from '../server/relay/r2.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'textures-relay-'));
const PORT = 18000 + Math.floor(Math.random() * 1000);
const base = `http://127.0.0.1:${PORT}`;
let passed = 0;
const ok = (name, cond, detail = '') => { assert.ok(cond, `${name} ${detail}`); passed++; console.log(`ok ${name}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const probe = f => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const channels = f => Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', f]).toString());

// 6 s of stereo tone as WebM/Opus, the format Chrome's MediaRecorder sends.
const source = path.join(tmp, 'browser.webm');
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=6', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=6', '-filter_complex', 'amerge=inputs=2', '-c:a', 'libopus', '-b:a', '192k', source]);

const relay = spawn(process.execPath, [path.join(here, '../server/relay/relay.mjs')], {
  env: {...process.env, PORT: String(PORT), DEV_TOKEN: 'test-token', OUTPUT_FILE: path.join(tmp, 'live.mp3'), RECORD_DIR: path.join(tmp, 'rec'), SUPABASE_URL: '', ICECAST_URL: '', RESUME_MS: '2500', STANDBY_DIR: path.join(tmp, 'standby'), STANDBY_NOW: path.join(tmp, 'now.txt')},
  stdio: ['ignore', 'pipe', 'pipe'],
});
let relayLog = '';
relay.stdout.on('data', d => { relayLog += d; });
relay.stderr.on('data', d => { relayLog += d; });

function connect(token, title = '') {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/live${title ? `?title=${encodeURIComponent(title)}` : ''}`, token ? ['textures', token] : []);
  ws.binaryType = 'arraybuffer';
  const closed = new Promise(r => ws.addEventListener('close', e => r(e)));
  const opened = new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const live = new Promise(r => ws.addEventListener('message', e => { try { const m = JSON.parse(e.data); if (m.type === 'live') r(m); } catch { /* binary */ } }));
  return {ws, closed, opened, live};
}

try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* starting */ } await sleep(100); }
  const health = await (await fetch(`${base}/health`)).json();
  ok('relay starts in local mode', health.ok && health.mode === 'local');

  const bad = connect('wrong-token');
  const badClose = await bad.closed;
  ok('a wrong sign-in is refused', badClose.code === 4401, `(got ${badClose.code})`);

  ok('status says off air before anyone goes live', (await (await fetch(`${base}/status`)).json()).live === false);

  const a = connect('test-token', 'Test session');
  await a.opened;
  const started = await a.live;
  ok('the broadcaster is told they are live', !!started.since);
  const status = await (await fetch(`${base}/status`)).json();
  const today = new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi'}).toUpperCase();
  ok('status reports live as TEXTURES · date · title', status.live === true && status.title === `TEXTURES · ${today} · Test session`);

  const b = connect('test-token');
  const bClose = await b.closed;
  ok('only one person can be live at a time', bClose.code === 4409 && /live right now/.test(bClose.reason), `(got ${bClose.code} ${bClose.reason})`);

  // Send the audio in browser-sized chunks (MediaRecorder sends one roughly every second).
  const bytes = fs.readFileSync(source);
  for (let at = 0; at < bytes.length; at += 8192) { a.ws.send(bytes.subarray(at, at + 8192)); await sleep(5); }
  a.ws.send('end');
  const aClose = await a.closed;
  ok('ending the broadcast closes cleanly', aClose.code === 1000, `(got ${aClose.code})`);
  for (let i = 0; i < 50 && (await (await fetch(`${base}/status`)).json()).live; i++) await sleep(100);
  ok('status returns to off air', (await (await fetch(`${base}/status`)).json()).live === false);

  const liveFile = path.join(tmp, 'live.mp3');
  const rec = fs.readdirSync(path.join(tmp, 'rec')).filter(f => f.endsWith('.mp3')).map(f => path.join(tmp, 'rec', f));
  ok('the live stream came out as MP3', fs.existsSync(liveFile) && Math.abs(probe(liveFile) - 6) < 0.5, `(duration ${fs.existsSync(liveFile) ? probe(liveFile) : 'missing'})`);
  ok('the live stream is stereo', channels(liveFile) === 2);
  ok('the show was recorded', rec.length === 1 && Math.abs(probe(rec[0]) - 6) < 0.5);
  const kbps = f => fs.statSync(f).size * 8 / probe(f) / 1000;
  ok('stream ~128 kbps and recording ~192 kbps', Math.abs(kbps(liveFile) - 128) < 12 && Math.abs(kbps(rec[0]) - 192) < 16, `(${kbps(liveFile).toFixed(0)} / ${kbps(rec[0]).toFixed(0)})`);

  const stop = await fetch(`${base}/stop`, {method: 'POST'});
  ok('only an admin can stop a broadcast', stop.status === 403);

  const recs = () => fs.readdirSync(path.join(tmp, 'rec')).filter(f => f.endsWith('.mp3')).map(f => path.join(tmp, 'rec', f));
  // A short drop (Wi-Fi blip): the show is held, Go live reconnects, and it carries on as one show and one recording.
  const before = recs().length;
  const r1 = connect('test-token', 'Resume test');
  const r1live = await r1.live;
  for (let at = 0; at < bytes.length / 2; at += 8192) { r1.ws.send(bytes.subarray(at, at + 8192)); await sleep(5); }
  r1.ws.close();
  await sleep(400);
  const heldStatus = await (await fetch(`${base}/status`)).json();
  ok('a dropped connection holds the show (still live, reconnecting)', heldStatus.live === true && heldStatus.reconnecting === true, JSON.stringify(heldStatus));
  const other = connect('test-token');
  const r2live = await other.live;
  ok('reconnecting carries on the same show', r2live.resumed === true && r2live.since === r1live.since, JSON.stringify(r2live));
  ok('…and it is no longer marked as reconnecting', !(await (await fetch(`${base}/status`)).json()).reconnecting);
  for (let at = 0; at < bytes.length; at += 8192) { other.ws.send(bytes.subarray(at, at + 8192)); await sleep(5); }
  other.ws.send('end');
  await other.closed;
  for (let i = 0; i < 50 && (await (await fetch(`${base}/status`)).json()).live; i++) await sleep(100);
  const joined = recs().filter(f => !rec.includes(f));
  ok('…with one recording joined from both parts', recs().length === before + 1 && joined.length === 1 && probe(joined[0]) > 8 && probe(joined[0]) < 10, `(${recs().length - before} new, ${joined[0] ? probe(joined[0]).toFixed(1) : '-'} s)`);
  ok('…and no part files left behind', !recs().some(f => /-part\d+\.mp3$/.test(f)));

  // The laptop noticed the drop first: its reconnection (resume=1) takes over a show the server still thinks is live.
  const t1 = connect('test-token', 'Takeover test');
  const t1live = await t1.live;
  for (let at = 0; at < bytes.length / 2; at += 8192) { t1.ws.send(bytes.subarray(at, at + 8192)); await sleep(5); }
  const t2 = new WebSocket(`ws://127.0.0.1:${PORT}/live?title=Takeover%20test&resume=1`, ['textures', 'test-token']);
  const t2live = await new Promise(r => t2.addEventListener('message', e => { try { const m = JSON.parse(e.data); if (m.type === 'live') r(m); } catch {} }));
  ok('a reconnection from the same person takes over the show', t2live.resumed === true && t2live.since === t1live.since);
  t2.send('end');
  for (let i = 0; i < 50 && (await (await fetch(`${base}/status`)).json()).live; i++) await sleep(100);
  ok('…and the show then ends normally', (await (await fetch(`${base}/status`)).json()).live === false);
  try { t1.ws.close(); } catch {}
  await sleep(300);

  // A long drop (lid shut, no reconnection): after the hold the show ends and its recording is kept.
  const c = connect('test-token');
  await c.live;
  for (let at = 0; at < bytes.length / 2; at += 8192) { c.ws.send(bytes.subarray(at, at + 8192)); await sleep(5); }
  c.ws.close();
  for (let i = 0; i < 60 && (await (await fetch(`${base}/status`)).json()).live; i++) await sleep(100);
  ok('without a reconnection the show ends after the hold', (await (await fetch(`${base}/status`)).json()).live === false);
  ok('…and its recording is kept', recs().length === before + 3);

  // Safari's MediaRecorder sends fragmented MP4 with AAC instead of WebM; the relay must take that too.
  const safari = path.join(tmp, 'safari.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-ac', '2', '-c:a', 'aac', '-b:a', '160k', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', safari]);
  const d = connect('test-token', 'Safari test');
  await d.live;
  const sb = fs.readFileSync(safari);
  for (let at = 0; at < sb.length; at += 8192) { d.ws.send(sb.subarray(at, at + 8192)); await sleep(5); }
  d.ws.send('end');
  await d.closed;
  for (let i = 0; i < 50 && (await (await fetch(`${base}/status`)).json()).live; i++) await sleep(100);
  ok('Safari’s MP4/AAC is accepted and streamed', Math.abs(probe(liveFile) - 4) < 0.5, `(duration ${probe(liveFile)})`);

  // R2 request signing: well-formed headers (verified against real R2 only once an account exists).
  const s = signedPut({key: 'recordings/a b.mp3', contentType: 'audio/mpeg', payloadHash: 'UNSIGNED', length: 10, now: new Date('2026-12-02T10:00:00Z'), env: {R2_ACCOUNT_ID: 'acct', R2_ACCESS_KEY_ID: 'AKID', R2_SECRET_ACCESS_KEY: 'secret', R2_BUCKET: 'bucket'}});
  ok('R2 uploads are signed with SigV4 for the right bucket and key', s.url === 'https://acct.r2.cloudflarestorage.com/bucket/recordings/a%20b.mp3' && /^AWS4-HMAC-SHA256 Credential=AKID\/20261202\/auto\/s3\/aws4_request, SignedHeaders=content-length;content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/.test(s.headers.authorization));

  // --- Staff media tools (local mode: files land in rec/media instead of R2).
  const auth = {Authorization: 'Bearer test-token'};
  const wav = path.join(tmp, 'song.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-ac', '2', wav]);
  const noAuth = await fetch(`${base}/upload?name=song.wav`, {method: 'POST', body: fs.readFileSync(wav)});
  ok('uploading audio needs a staff sign-in', noAuth.status === 403);
  const notAudio = await fetch(`${base}/upload?name=notes.wav`, {method: 'POST', headers: auth, body: Buffer.from('this is not audio at all')});
  ok('a file that isn’t audio is refused', notAudio.status === 415, `(${notAudio.status})`);
  const up = await (await fetch(`${base}/upload?name=My%20Song.wav`, {method: 'POST', headers: {...auth, 'Content-Type': 'audio/wav'}, body: fs.readFileSync(wav)})).json();
  const upFile = path.join(tmp, 'rec', 'media', String(up.url).replace(/^local:/, ''));
  ok('a WAV upload is converted to MP3 and stored', /^local:uploads\/\d{4}-\d{2}-\d{2}-my-song-[\w]+\.mp3$/.test(up.url) && fs.existsSync(upFile) && Math.abs(probe(upFile) - 4) < 0.3 && up.seconds === 4, JSON.stringify(up));
  ok('…and no temporary files are left', fs.readdirSync(path.join(tmp, 'rec', 'work')).length === 0);

  // Off-air rotation: staff add tracks, edit credits, reorder, shuffle and remove; the site credits the one playing.
  const sbDir = path.join(tmp, 'standby');
  const post = (p, body) => fetch(`${base}${p}`, {method: 'POST', headers: {...auth, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  ok('changing the off-air music needs a staff sign-in', (await fetch(`${base}/standby/tracks`, {method: 'POST', body: '{}'})).status === 403 && (await fetch(`${base}/standby`, {method: 'POST', body: '{}'})).status === 403);
  const up2 = await (await fetch(`${base}/upload?name=Second.wav`, {method: 'POST', headers: auth, body: fs.readFileSync(wav)})).json();
  await post('/standby/tracks', {url: up.url, title: 'Haze', artist: 'Kimina', link: 'https://kimina.co.ke'});
  const added = await (await post('/standby/tracks', {url: up2.url, title: 'Not Right Now', artist: 'Basthma feat. Zowie Kengocha', album: 'Ngamani', link: 'javascript:alert(1)'})).json();
  const lines = () => fs.readFileSync(path.join(sbDir, 'playlist.txt'), 'utf8').trim().split('\n');
  ok('staff add tracks to the rotation (shuffled by default)', added.tracks.length === 2 && added.shuffle === true && added.tracks[1].seconds === 4 && fs.readFileSync(path.join(sbDir, 'shuffle'), 'utf8').trim() === 'on', JSON.stringify(added));
  ok('…the player gets each file with its credit', lines().length === 2 && lines()[1].split('\t')[1] === 'Textures · off air · Not Right Now · Basthma feat. Zowie Kengocha' && fs.existsSync(lines()[0].split('\t')[0]));
  ok('…odd links are dropped and the public list shows no file paths', added.tracks[1].link === '' && !JSON.stringify(added).includes(sbDir));
  const [haze, nrn] = added.tracks;
  const re = await (await post('/standby', {shuffle: false, tracks: [{...nrn, title: 'Not Right Now (edit)'}, haze]})).json();
  ok('staff reorder, edit credits and turn shuffle off', re.tracks.map(t => t.title).join('|') === 'Not Right Now (edit)|Haze' && re.shuffle === false && lines()[0].includes('Not Right Now (edit)') && fs.readFileSync(path.join(sbDir, 'shuffle'), 'utf8').trim() === 'off', JSON.stringify(re));
  fs.writeFileSync(path.join(tmp, 'now.txt'), `${haze.id}\tTextures · off air · Haze · Kimina\n`);
  const nowList = await (await fetch(`${base}/standby`)).json();
  await post('/standby', {shuffle: true, tracks: [nrn, haze]});   // also refreshes the status feed
  const offStatus = await (await fetch(`${base}/status`)).json();
  ok('the site credits the track playing off air', nowList.now?.title === 'Haze' && offStatus.live === false && offStatus.offair?.title === 'Haze' && offStatus.offair?.artist === 'Kimina', JSON.stringify(offStatus));
  const files = () => fs.readdirSync(sbDir).filter(f => f.endsWith('.mp3')).length;
  const removed = await (await post('/standby', {shuffle: true, tracks: [haze]})).json();
  ok('removing a track deletes its file', removed.tracks.length === 1 && files() === 1 && lines().length === 1);

  // Two 5 s "recordings" of the night, same format as the relay writes.
  for (const [n, f] of [['night-a.mp3', 300], ['night-b.mp3', 500]]) execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=${f}:duration=5`, '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k', path.join(tmp, 'rec', n)]);
  const join = async body => {
    const r = await fetch(`${base}/stitch`, {method: 'POST', headers: {...auth, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const j = await r.json();
    if (!j.job) return {status: r.status, ...j};
    for (let i = 0; i < 100; i++) { const st = await (await fetch(`${base}/stitch/${j.job}`)).json(); if (st.state !== 'working') return st; await sleep(100); }
    return {state: 'timeout'};
  };
  const straight = await join({broadcasts: ['night-a.mp3', 'night-b.mp3'], crossfade: 0, date: '2026-12-08'});
  const sFile = path.join(tmp, 'rec', 'media', String(straight.url).replace(/^local:/, ''));
  ok('two recordings join straight into one file', straight.state === 'done' && Math.abs(probe(sFile) - 10) < 0.3, JSON.stringify(straight));
  const faded = await join({broadcasts: ['night-a.mp3', 'night-b.mp3'], crossfade: 2, date: '2026-12-08'});
  const fFile = path.join(tmp, 'rec', 'media', String(faded.url).replace(/^local:/, ''));
  ok('…or with a crossfade (2 s shorter)', faded.state === 'done' && Math.abs(probe(fFile) - 8) < 0.3 && /textures-2026-12-08-joined-/.test(faded.url), JSON.stringify(faded));
  // Make mono: a mono copy of a stored file, same length; stereo-only, staff-only.
  const monoJob = async u => {
    const r = await fetch(`${base}/mono`, {method: 'POST', headers: {...auth, 'Content-Type': 'application/json'}, body: JSON.stringify({url: u})});
    const j = await r.json();
    if (!j.job) return {status: r.status, ...j};
    for (let i = 0; i < 100; i++) { const st = await (await fetch(`${base}/stitch/${j.job}`)).json(); if (st.state !== 'working') return st; await sleep(100); }
    return {state: 'timeout'};
  };
  const mono = await monoJob(faded.url);
  const mFile = path.join(tmp, 'rec', 'media', String(mono.url).replace(/^local:/, ''));
  ok('a stereo mix gets a mono copy of the same length', mono.state === 'done' && mono.side === 'both' && channels(mFile) === 1 && Math.abs(probe(mFile) - 8) < 0.3 && /-mono-\w+\.mp3$/.test(mono.url) && fs.existsSync(fFile), JSON.stringify(mono));
  // A recording with sound only on the left (a mixer in one input): the mono copy keeps the left at full level.
  const lone = path.join(tmp, 'rec', 'media', 'recordings', 'left-only.mp3');
  fs.mkdirSync(path.dirname(lone), {recursive: true});
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-af', 'pan=stereo|c0=c0|c1=0*c0', '-c:a', 'libmp3lame', '-b:a', '192k', lone]);
  const lm = await monoJob('local:recordings/left-only.mp3');
  const lmFile = path.join(tmp, 'rec', 'media', String(lm.url).replace(/^local:/, ''));
  const vd = f => Number(/max_volume: (-?[\d.]+)/.exec(spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-']).stderr.toString())?.[1]);
  ok('…a one-sided recording keeps the side with sound at full level', lm.state === 'done' && lm.side === 'left' && channels(lmFile) === 1 && Math.abs(vd(lmFile) - vd(lone)) < 1.5, JSON.stringify(lm) + ` ${vd(lmFile)} vs ${vd(lone)}`);
  const again = await monoJob(mono.url);
  ok('…a mono file isn’t done twice', again.state === 'failed' && /already mono/.test(again.error), JSON.stringify(again));
  ok('…only Textures storage and staff', (await monoJob('https://example.com/x.mp3')).status === 400 && (await fetch(`${base}/mono`, {method: 'POST', body: '{}'})).status === 403);
  const missing = await join({broadcasts: ['nope.mp3']});
  ok('a missing recording fails clearly', missing.state === 'failed' && /missing/.test(missing.error), JSON.stringify(missing));
  const noStaff = await fetch(`${base}/stitch`, {method: 'POST', body: '{}'});
  ok('joining needs a staff sign-in', noStaff.status === 403);
  const onAir = connect('test-token', 'Busy');
  await onAir.live;
  const refused = await join({broadcasts: ['night-a.mp3', 'night-b.mp3']});
  ok('joining is refused while someone is on air', refused.status === 409 && /on air/.test(refused.error), JSON.stringify(refused));
  onAir.ws.send('end');
  await onAir.closed;

  // Space for uploads: staff only; local mode reports the server disk (no R2 or Supabase configured).
  const stNo = await fetch(`${base}/storage`);
  ok('the storage numbers need a staff sign-in', stNo.status === 403);
  const st = await (await fetch(`${base}/storage`, {headers: auth})).json();
  ok('…and report the server disk', st.disk && st.disk.total > 0 && st.disk.free > 0 && st.disk.free <= st.disk.total && !st.r2 && !st.images, JSON.stringify(st));
  const r2env = {R2_ACCOUNT_ID: 'acct', R2_ACCESS_KEY_ID: 'AKID', R2_SECRET_ACCESS_KEY: 'secret', R2_BUCKET: 'bucket'};
  const sl = signedList({query: {'list-type': '2', 'continuation-token': 'a/b+c='}, env: r2env, now: new Date('2026-12-22T10:00:00Z')});
  ok('R2 listing is signed with SigV4 and the query encoded', sl.url === 'https://acct.r2.cloudflarestorage.com/bucket?continuation-token=a%2Fb%2Bc%3D&list-type=2' && /SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/.test(sl.headers.authorization));
  const pages = ['<ListBucketResult><Contents><Key>a</Key><Size>100</Size></Contents><Contents><Key>b</Key><Size>250</Size></Contents><IsTruncated>true</IsTruncated><NextContinuationToken>t&amp;1</NextContinuationToken></ListBucketResult>', '<ListBucketResult><Contents><Key>c</Key><Size>5</Size></Contents><IsTruncated>false</IsTruncated></ListBucketResult>'];
  const seen = [];
  const usage = await bucketUsage({env: r2env, fetchFn: async u => { seen.push(u); return {ok: true, text: async () => pages[seen.length - 1]}; }});
  ok('R2 usage adds up every page of the listing', usage.bytes === 355 && usage.files === 3 && seen.length === 2 && seen[1].includes('continuation-token=t%261'), JSON.stringify(usage));

  // Big recordings are streamed to R2, not read whole into memory (a 700 MB show killed the relay on 22 Dec 2026).
  const bigFile = path.join(tmp, 'big.mp3');
  fs.writeFileSync(bigFile, Buffer.alloc(5 * 1048576, 7));
  let sent = null;
  await putObject({key: 'recordings/big.mp3', file: bigFile, contentType: 'audio/mpeg', env: r2env, send: async (u, headers, file) => { let got = 0; const h = (await import('node:crypto')).createHash('sha256'); for await (const c of fs.createReadStream(file)) { got += c.length; h.update(c); } sent = {got, hash: h.digest('hex'), claimed: headers['x-amz-content-sha256'], len: headers['content-length'], stream: true}; return {ok: true}; }});
  ok('recordings go to R2 as a stream with the right length and hash', sent && sent.stream && sent.got === 5 * 1048576 && sent.len === String(5 * 1048576) && sent.hash === sent.claimed, JSON.stringify(sent));

  // After a show: the server's copy is deleted once R2 has the recording, and kept if the upload fails.
  const recA = path.join(tmp, 'show-a.mp3'), recB = path.join(tmp, 'show-b.mp3');
  fs.writeFileSync(recA, Buffer.alloc(1024, 1)); fs.writeFileSync(recB, Buffer.alloc(1024, 2));
  await uploadAndRemove({key: 'recordings/a.mp3', file: recA, contentType: 'audio/mpeg', env: r2env, send: async () => ({ok: true})});
  let failed = false;
  await uploadAndRemove({key: 'recordings/b.mp3', file: recB, contentType: 'audio/mpeg', env: r2env, send: async () => ({ok: false, status: 500, text: async () => 'nope'})}).catch(() => { failed = true; });
  ok('the server copy of a recording is deleted after a good upload, and kept after a failed one', !fs.existsSync(recA) && failed && fs.existsSync(recB));

  console.log(`Passed ${passed} relay checks.`);
} catch (e) {
  console.error(e.message, '\n--- relay log ---\n', relayLog);
  process.exitCode = 1;
} finally {
  relay.kill('SIGTERM');
  fs.rmSync(tmp, {recursive: true, force: true});
}
