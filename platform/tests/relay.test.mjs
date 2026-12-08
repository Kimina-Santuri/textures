// End-to-end relay test: a synthetic tone goes in like a browser would send it; MP3 stream + recording come out.
// Runs the relay in local mode writing to a file (no Icecast, no network accounts, no audio played).
//   node platform/tests/relay.test.mjs
import {spawn, execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {signedPut} from '../server/relay/r2.mjs';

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
  env: {...process.env, PORT: String(PORT), DEV_TOKEN: 'test-token', OUTPUT_FILE: path.join(tmp, 'live.mp3'), RECORD_DIR: path.join(tmp, 'rec'), SUPABASE_URL: '', ICECAST_URL: ''},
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

  // A dropped connection (laptop lid shut, network gone) also ends the broadcast and keeps the recording.
  const c = connect('test-token');
  await c.live;
  for (let at = 0; at < bytes.length / 2; at += 8192) { c.ws.send(bytes.subarray(at, at + 8192)); await sleep(5); }
  c.ws.close();
  for (let i = 0; i < 50 && (await (await fetch(`${base}/status`)).json()).live; i++) await sleep(100);
  ok('a dropped connection ends the broadcast', (await (await fetch(`${base}/status`)).json()).live === false);
  ok('…and its recording is kept', fs.readdirSync(path.join(tmp, 'rec')).filter(f => f.endsWith('.mp3')).length === 2);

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

  console.log(`Passed ${passed} relay checks.`);
} catch (e) {
  console.error(e.message, '\n--- relay log ---\n', relayLog);
  process.exitCode = 1;
} finally {
  relay.kill('SIGTERM');
  fs.rmSync(tmp, {recursive: true, force: true});
}
