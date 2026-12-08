// Real-Icecast test, end to end on this machine: standby fallback, data-saver stream, safety limiter, now-playing
// text, the cached status feed, BUTT shows and listener numbers per show.
// Runs Icecast (the same 2.4 config the server gets, with local paths and a random port), the standby loop and the
// relay; a listener stays connected while a DJ goes live and stops. No audio is played; everything is analysed.
// Skips if Icecast isn't installed (macOS: brew install icecast).
//   node platform/tests/icecast.test.mjs
import {spawn, spawnSync, execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
let icecastBin = '';
try { icecastBin = execFileSync('sh', ['-c', 'command -v icecast'], {encoding: 'utf8'}).trim(); } catch { /* not installed */ }
if (!icecastBin) { console.log('Skipped: Icecast not installed (brew install icecast).'); process.exit(0); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'textures-icecast-'));
const ICE = 19000 + Math.floor(Math.random() * 500);
const RELAY = ICE + 600;
const PW = 'test-source-pw';
let passed = 0;
const ok = (name, cond, detail = '') => { assert.ok(cond, `${name} ${detail}`); passed++; console.log(`ok ${name}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const procs = [];
const run = (cmd, args, env = {}) => {
  const p = spawn(cmd, args, {env: {...process.env, ...env}, stdio: ['pipe', 'pipe', 'pipe']});
  p.out = ''; p.stdout.on('data', d => { p.out += d; }); p.stderr.on('data', d => { p.out += d; });
  procs.push(p); return p;
};

// Icecast config from the real template: trial-style values, local paths, no user switch.
const share = path.resolve(path.dirname(fs.realpathSync(icecastBin)), '../share/icecast');
fs.mkdirSync(path.join(tmp, 'log'));
const xml = fs.readFileSync(path.join(here, '../server/setup/icecast.xml.template'), 'utf8')
  .replaceAll('{{STREAM_HOST}}', '127.0.0.1').replaceAll('{{BIND}}', '127.0.0.1').replaceAll('{{ADMIN_EMAIL}}', 'test@example.org')
  .replaceAll('{{MAX_LISTENERS}}', '50').replaceAll('{{SOURCE_PASSWORD}}', PW).replaceAll('{{RELAY_PASSWORD}}', 'r')
  .replaceAll('{{ADMIN_PASSWORD}}', 'test-admin-pw').replace('<port>8000</port>', `<port>${ICE}</port>`)
  .replace('/usr/share/icecast2/web', `${share}/web`).replace('/usr/share/icecast2/admin', `${share}/admin`)
  .replace('/usr/share/icecast2', share).replace('/var/log/icecast2', path.join(tmp, 'log'))
  .replace(/<changeowner>.*<\/changeowner>/, '');
fs.writeFileSync(path.join(tmp, 'icecast.xml'), xml);

// Audio: the standby loop is a 1 kHz tone; the DJ sends 220/330 Hz, 6 dB too hot (peaks well above full scale).
const standbyFile = path.join(tmp, 'standby.mp3');
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=4', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', standbyFile]);
const djFile = path.join(tmp, 'dj.webm');
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=8', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=8',
  '-filter_complex', 'amerge=inputs=2,aformat=sample_fmts=flt,volume=8', '-c:a', 'libopus', '-b:a', '192k', djFile]);

const iceUrl = `icecast://source:${PW}@127.0.0.1:${ICE}/live`;
const status = async () => (await (await fetch(`http://127.0.0.1:${ICE}/status-json.xsl`)).json()).icestats;
// The admin stats include the hidden /standby mount (status-json leaves it out).
const mounts = async () => {
  const x = await (await fetch(`http://127.0.0.1:${ICE}/admin/stats`, {headers: {Authorization: 'Basic ' + Buffer.from('admin:test-admin-pw').toString('base64')}})).text();
  return [...x.matchAll(/<source mount="([^"]+)">([\s\S]*?)<\/source>/g)].map(([, mount, body]) =>
    ({listenurl: mount, title: (/<title>([\s\S]*?)<\/title>/.exec(body)?.[1] || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&')}));
};

// Peak level (dBFS) of an audio file, and which tone dominates each half second of the listener's capture.
const peakDb = f => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], {encoding: 'utf8'});
  return Number(/max_volume: (-?[\d.]+) dB/.exec(r.stderr)[1]);
};
function toneTimeline(f) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], {maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore']}); // splice points log harmless frame errors
  const x = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1);
  const power = (seg, hz) => { // Goertzel
    const k = 2 * Math.cos(2 * Math.PI * hz / 8000); let a = 0, b = 0;
    for (const v of seg) { const c = v + k * a - b; b = a; a = c; }
    return a * a + b * b - k * a * b;
  };
  const out = [];
  for (let i = 0; i + 4000 <= x.length; i += 4000) {
    const seg = x.subarray(i, i + 4000);
    const s = power(seg, 1000), l = power(seg, 220) + power(seg, 330);
    out.push(Math.max(s, l) < 1e9 ? '.' : s > l ? 'S' : 'L');
  }
  return out.join('');
}

const statusUrl = `http://127.0.0.1:${ICE}/status-json.xsl`;
const relayBase = `http://127.0.0.1:${RELAY}`;
const listed = async mount => { const s = (await status()).source; return (Array.isArray(s) ? s : s ? [s] : []).find(x => x.listenurl?.endsWith(mount) && (x.stream_start || x.stream_start_iso8601)); }; // stale entries linger
const relayStatus = async () => (await fetch(`${relayBase}/status`)).json();
const waitFor = async (cond, ms = 8000) => { for (let t = 0; t < ms; t += 200) { if (await cond()) return true; await sleep(200); } return false; };
const kbps = f => {
  const r = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=bit_rate,sample_rate', '-of', 'json', f]).toString()).streams[0];
  return {kbps: Number(r.bit_rate) / 1000, rate: Number(r.sample_rate)};
};

try {
  const ice = run(icecastBin, ['-c', path.join(tmp, 'icecast.xml')]);
  for (let i = 0; i < 50; i++) { try { await status(); break; } catch { await sleep(100); } }
  ok('Icecast starts with the server config', !!(await status()).server_id, ice.out);

  run('bash', [path.join(here, '../server/setup/standby.sh')], {ICECAST_URL: iceUrl, STANDBY_FILE: standbyFile, STANDBY_CHECK_SECONDS: '1', STANDBY_DIR: path.join(tmp, 'rotation'), STANDBY_NOW: path.join(tmp, 'now.txt')});
  for (let i = 0; i < 50 && !(await mounts()).some(m => m.listenurl?.endsWith('/standby')); i++) await sleep(100);
  ok('the standby loop is on air', (await mounts()).some(m => m.listenurl?.endsWith('/standby')));
  await sleep(2500);
  const standbyTitle = (await mounts()).find(m => m.listenurl?.endsWith('/standby'))?.title;
  ok('standby shows "Textures · back soon" in players', standbyTitle === 'Textures · back soon', `(got ${standbyTitle})`);
  // Off-air music set from the editor: the relay writes standby.txt (credits) and a new standby.mp3; the loop follows.
  const sbTitle = async () => (await mounts()).find(m => m.listenurl?.endsWith('/standby'))?.title;
  fs.writeFileSync(path.join(tmp, 'standby.txt'), 'Textures · off air · Haze · Kimina');
  let credited = false;
  for (let i = 0; i < 60 && !credited; i++) { await sleep(200); credited = (await sbTitle()) === 'Textures · off air · Haze · Kimina'; }
  ok('new off-air credits reach players without a restart', credited, `(got ${await sbTitle()})`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=5', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', `${standbyFile}.new`]);
  fs.renameSync(`${standbyFile}.new`, standbyFile);
  await sleep(2500);
  let back = false;
  for (let i = 0; i < 60 && !back; i++) { back = (await sbTitle()) === 'Textures · off air · Haze · Kimina'; if (!back) await sleep(200); }
  ok('new off-air music is picked up and the loop comes straight back, credits kept', back, `(got ${await sbTitle()})`);
  // The off-air rotation (what the editor sets): two short tracks, shuffled; each one's credit as it starts.
  const rot = path.join(tmp, 'rotation');
  fs.mkdirSync(rot);
  for (const n of ['a', 'b']) execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=3', '-ac', '2', '-ar', '48000', '-c:a', 'libmp3lame', '-b:a', '128k', path.join(rot, `${n}.mp3`)]);
  fs.writeFileSync(path.join(rot, 'shuffle'), 'on\n');
  fs.writeFileSync(path.join(rot, 'playlist.txt'), `${path.join(rot, 'a.mp3')}\tTextures · off air · Track A · Basthma\tta\n${path.join(rot, 'b.mp3')}\tTextures · off air · Track B · Basthma\ttb\n`);
  const seen = new Set();
  let nowIds = new Set();
  for (let i = 0; i < 70 && seen.size < 2; i++) {
    const t = await sbTitle();
    if (/Track [AB]/.test(t || '')) seen.add(t);
    try { nowIds.add(fs.readFileSync(path.join(tmp, 'now.txt'), 'utf8').split('\t')[0]); } catch { /* not yet */ }
    await sleep(250);
  }
  ok('the off-air rotation plays every track, each with its own credit', seen.size === 2, `(saw ${[...seen].join(' / ')})`);
  ok('…and notes the track playing for the website', nowIds.has('ta') && nowIds.has('tb'), `(${[...nowIds].join(',')})`);
  ok('…without the stream dropping', (await mounts()).some(m => m.listenurl?.endsWith('/standby')));
  // Editing a credit (same tracks): the track playing keeps playing and its credit changes. 20 s tracks for room.
  for (const n of ['c', 'd']) execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=20', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', path.join(rot, `${n}.mp3`)]);
  const longList = cred => `${path.join(rot, 'c.mp3')}\tTextures · off air · Track C · ${cred}\ttc\n${path.join(rot, 'd.mp3')}\tTextures · off air · Track D · ${cred}\ttd\n`;
  const writeList = text => { fs.writeFileSync(path.join(rot, 'playlist.txt.tmp'), text); fs.renameSync(path.join(rot, 'playlist.txt.tmp'), path.join(rot, 'playlist.txt')); };
  writeList(longList('Basthma'));
  let playingId = '';
  for (let i = 0; i < 60 && !/^t[cd]$/.test(playingId); i++) { await sleep(200); try { playingId = fs.readFileSync(path.join(tmp, 'now.txt'), 'utf8').split('\t')[0]; } catch { /* not yet */ } }
  await sleep(1500);
  writeList(longList('Basthma x Xtatic'));
  fs.writeFileSync(path.join(rot, 'shuffle'), 'on\n');   // rewritten on every save; same setting
  let edited = false;
  for (let i = 0; i < 50 && !edited; i++) { await sleep(150); edited = /Basthma x Xtatic/.test((await sbTitle()) || ''); }
  const stillId = fs.readFileSync(path.join(tmp, 'now.txt'), 'utf8').split('\t')[0];
  ok('editing a credit updates it without skipping the track', edited && stillId === playingId, `(${playingId} → ${stillId}, ${await sbTitle()})`);

  // Data saver: re-encodes whatever /live carries (standby now) at 64 kbps.
  // Restarted when it stops, like systemd does on the server (Restart=always).
  run('bash', ['-c', `while true; do bash "${path.join(here, '../server/setup/lite.sh')}"; sleep 1; done`], {ICECAST_URL: iceUrl});
  ok('the data-saver stream is on air', await waitFor(async () => !!(await listed('/lite'))));

  // Two listeners tune in before anyone is live, one per stream, and stay connected for the whole test.
  const capture = path.join(tmp, 'listener.mp3');
  const liteCapture = path.join(tmp, 'listener-lite.mp3');
  const listener = run('curl', ['-sS', '-N', '-o', capture, `http://127.0.0.1:${ICE}/live`]);
  const liteListener = run('curl', ['-sS', '-N', '-o', liteCapture, `http://127.0.0.1:${ICE}/lite`]);
  await sleep(3000);
  ok('a listener on /live hears standby instead of an error', fs.existsSync(capture) && fs.statSync(capture).size > 20000);

  const relay = run(process.execPath, [path.join(here, '../server/relay/relay.mjs')], {
    PORT: String(RELAY), DEV_TOKEN: 'test-token', ICECAST_URL: iceUrl, ICECAST_STATUS_URL: statusUrl, POLL_MS: '1000', BUTT_GRACE_MS: '3000',
    RECORD_DIR: path.join(tmp, 'rec'), SUPABASE_URL: '', OUTPUT_FILE: '', R2_BUCKET: '',
  });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${relayBase}/health`)).ok) break; } catch { /* starting */ } await sleep(100); }
  await sleep(1500);
  ok('off air: status says so and counts nobody (standby listeners aren\'t a show)', await (async () => { const s = await relayStatus(); return s.live === false && s.listeners === 0; })());

  // --- Go live from the browser.
  const ws = new WebSocket(`ws://127.0.0.1:${RELAY}/live?title=${encodeURIComponent('Test session')}`, ['textures', 'test-token']);
  const closed = new Promise(r => ws.addEventListener('close', e => r(e)));
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  const bytes = fs.readFileSync(djFile);
  const chunk = Math.ceil(bytes.length / 32);
  let liveTitle = '', during = null, notModified = 0;
  for (let i = 0, at = 0; at < bytes.length; at += chunk, i++) {
    ws.send(bytes.subarray(at, at + chunk));
    await sleep(250);
    if (i === 26) {
      liveTitle = (await mounts()).find(m => m.listenurl?.endsWith('/live'))?.title || '';
      const r1 = await fetch(`${relayBase}/status`);
      during = await r1.json();
      const r2 = await fetch(`${relayBase}/status`, {headers: {'If-None-Match': r1.headers.get('etag')}});
      notModified = r2.status;
      during.cache = r1.headers.get('cache-control');
    }
  }
  const today = new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi'}).toUpperCase();
  ok('players show "TEXTURES · date · title" while live (never an email)', liveTitle === `TEXTURES · ${today} · Test session`, `(got "${liveTitle}")`);
  ok('status: live from the browser, with title and DJ', during.live && during.source === 'browser' && during.title === `TEXTURES · ${today} · Test session` && during.dj === 'Local DJ', JSON.stringify(during));
  ok('status counts both streams, not the data-saver encoder', during.listeners === 2, `(got ${during.listeners})`);
  ok('status is cacheable and answers 304 when unchanged', /max-age=1/.test(during.cache) && notModified === 304, `(${during.cache}, ${notModified})`);
  await sleep(1500);
  ws.send('end');
  await closed;
  ok('the show\'s listener numbers are kept (peak 2)', await waitFor(() => /broadcast stats: peak 2, average [12] listeners/.test(relay.out), 4000), relay.out.slice(-400));
  // Icecast 2.4.4 on macOS sometimes holds /live for its 10 s source timeout after a show ends (a race when the
  // data-saver encoder is listening). Measure it; the next show can start once it's free.
  const endedAt = Date.now();
  await sleep(1000);
  const freed = await waitFor(async () => !(await listed('/live')), 15000);
  const held = ((Date.now() - endedAt) / 1000).toFixed(1);
  console.log(`   /live free for the next show after ${held} s`);
  ok('/live is free for the next show within the 10 s source timeout', freed && Number(held) <= 12.5, `(${held} s)`);
  await sleep(2500);
  ok('the listener is still connected after the DJ stops', listener.exitCode === null);

  // --- A show sent with BUTT straight to Icecast (same tones as the DJ, so the timeline reads it as live).
  const butt = run('ffmpeg', ['-v', 'error', '-re', '-i', djFile, '-af', 'volume=0.1', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2',
    '-content_type', 'audio/mpeg', '-f', 'mp3', iceUrl]);
  await waitFor(async () => !!(await listed('/live')));
  await sleep(1000);
  execFileSync('curl', ['-fsS', '-o', '/dev/null', '-u', `source:${PW}`, `http://127.0.0.1:${ICE}/admin/metadata?mount=/live&mode=updinfo&song=Butt%20show`]);
  ok('a BUTT show appears in status', await waitFor(async () => { const s = await relayStatus(); return s.live && s.source === 'butt' && s.title === `TEXTURES · ${today} · Butt show`; }), JSON.stringify(await relayStatus()));
  const ws2 = new WebSocket(`ws://127.0.0.1:${RELAY}/live`, ['textures', 'test-token']);
  const c2 = await new Promise(r => ws2.addEventListener('close', e => r(e)));
  ok('Go live is refused politely while BUTT is on air', c2.code === 4409 && /BUTT/.test(c2.reason), `(${c2.code} ${c2.reason})`);
  await new Promise(r => butt.on('close', r));
  ok('the BUTT show is logged with its listener numbers', await waitFor(() => /BUTT broadcast ended; broadcast stats: peak 2/.test(relay.out), 15000), relay.out.slice(-400));
  await waitFor(async () => !(await listed('/live')), 15000);   // same possible hold after a BUTT show
  await sleep(3000);
  ok('both listeners stayed connected through everything', listener.exitCode === null && liteListener.exitCode === null);
  listener.kill('SIGTERM');
  liteListener.kill('SIGTERM');
  await sleep(300);

  const timeline = toneTimeline(capture);
  const liteTimeline = toneTimeline(liteCapture);
  console.log(`   /live heard (half seconds; S standby, L live): ${timeline}`);
  console.log(`   /lite heard:                                  ${liteTimeline}`);
  const shape = /^[S.]*S+[S.]*L{6,}[L.]*S+[S.]*L{6,}[L.]*S+[S.]*$/;
  ok('standby → Go live → standby → BUTT → standby on one connection', shape.test(timeline), `(${timeline})`);
  ok('…and the same on the data-saver stream', /^[S.]*S+[S.]*L{6,}[LS.]*L{6,}[L.]*S+[S.]*$/.test(liteTimeline), `(${liteTimeline})`);
  const lite = kbps(liteCapture);
  ok('the data saver is ~64 kbps at 32 kHz', Math.abs(lite.kbps - 64) < 4 && lite.rate === 32000, JSON.stringify(lite));

  const rec = fs.readdirSync(path.join(tmp, 'rec')).filter(f => f.endsWith('.mp3')).map(f => path.join(tmp, 'rec', f));
  const inPeak = peakDb(djFile), recPeak = peakDb(rec[0]);
  ok('the DJ sent peaks above full scale (test is meaningful)', inPeak >= 0, `(input peak ${inPeak} dB)`);
  ok('the limiter keeps the recording under about -1 dBFS', recPeak <= -0.5, `(recording peak ${recPeak} dB)`);
  console.log(`   input peak ${inPeak} dBFS → recording peak ${recPeak} dBFS`);
  console.log(`Passed ${passed} Icecast checks.`);
} catch (e) {
  for (const p of procs) if (p.out) console.error(`--- ${p.spawnargs.slice(0, 2).join(' ')}\n${p.out.slice(-1500)}`);
  try { console.error('--- icecast error.log\n' + fs.readFileSync(path.join(tmp, 'log', 'error.log'), 'utf8').split('\n').slice(-45).join('\n')); } catch { /* no log */ }
  throw e;
} finally {
  for (const p of procs) { try { p.kill('SIGTERM'); } catch { /* gone */ } }
  await sleep(300);
  fs.rmSync(tmp, {recursive: true, force: true});
}
