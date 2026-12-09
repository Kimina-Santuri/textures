// Tests for platform/web/textures-api.js in both modes, with fake browser storage and a fake Supabase/relay.
//   node platform/tests/api.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const code = fs.readFileSync(path.join(here, '../web/textures-api.js'), 'utf8');
let passed = 0;
const ok = async (name, fn) => { await fn(); passed++; console.log(`ok ${name}`); };

function browser(config, fetchImpl) {
  const store = new Map(), session = new Map();
  const storage = m => ({getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)});
  const window = {TEXTURES_CONFIG: config, addEventListener() {}};
  const context = vm.createContext({window, localStorage: storage(store), sessionStorage: storage(session), fetch: fetchImpl, console, Date, JSON, URL});
  vm.runInContext(code, context);
  return {api: window.TexturesAPI, store, session};
}

// ---- Local mode
{
  const {api, store} = browser({}, () => { throw new Error('no network in local mode'); });
  store.set('textures.mockups.v1', JSON.stringify({station: {tagline: 'Hi', intro: '', hours: 'Tue', live: false}, shows: [{id: 's1', title: 'A', published: true}, {id: 's2', title: 'Draft', published: false}], mixes: [], artists: [], gallery: [{id: 'g1', caption: 'x', published: true}]}));
  await ok('local mode is chosen without Supabase settings', () => assert.equal(api.mode, 'local'));
  await ok('public load returns published content only', async () => { const d = await api.load(); assert.deepEqual(d.shows.map(s => s.id), ['s1']); assert.equal(d.gallery.length, 1); assert.equal(d.station.tagline, 'Hi'); });
  await ok('staff load includes drafts', async () => assert.equal((await api.load({drafts: true})).shows.length, 2));
  let changes = 0; api.onChange(() => changes++);
  await ok('save inserts and updates, and tells designs', async () => {
    await api.save('shows', {id: 's3', title: 'New', published: true});
    await api.save('shows', {id: 's3', title: 'Renamed', published: true});
    const d = await api.load();
    assert.deepEqual(d.shows.map(s => s.title), ['A', 'Renamed']);
    assert.equal(changes, 2);
  });
  await ok('remove deletes', async () => { await api.remove('shows', 's3'); assert.equal((await api.load({drafts: true})).shows.length, 2); });
  await ok('unknown content types are refused', async () => { await assert.rejects(api.save('secrets', {id: 'x'}), /Unknown content type/); });
  await ok('local live() reports off air', async () => assert.equal((await api.live()).live, false));
  await ok('local sign-in is a stand-in session', async () => { await api.signIn('me@example.org'); assert.equal(api.session().local, true); await api.signOut(); assert.equal(api.session(), null); });
}

// ---- Supabase mode against a fake server
{
  const calls = [];
  const db = {
    station: [{id: 1, tagline: 'From the DB', intro: 'i', hours: 'h', live: true}],
    shows: [{id: 's1', title: 'Live wires', artist: 'Residents', show_date: '2026-12-08', start_time: '19:00:00', end_time: '22:00:00', tags: 't', description: 'd', poster: 'p.jpg', published: true, featured: true, position: 0}],
    mixes: [], artists: [],
    broadcasts: [{id: 'b1', title: 'Live wires', source: 'butt', status: 'ended', peak_listeners: 61, avg_listeners: 38}],
    gallery: [{id: 'g1', image: 'i.jpg', thumb: '', caption: 'c', place: 'Nairobi', photo_date: '2026-11-01', credit: 'A', published: true, position: 0}],
  };
  const fakeFetch = async (url, opts = {}) => {
    calls.push({url, opts});
    const u = new URL(url);
    const reply = (body, status = 200) => ({ok: status < 400, status, statusText: 'x', json: async () => body});
    if (u.pathname === '/auth/v1/token') return JSON.parse(opts.body).password === 'right' ? reply({access_token: 'jwt-123', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: {email: 'a@b.c'}}) : reply({error: 'invalid'}, 400);
    if (u.hostname === 'relay.test') return reply({live: true, source: 'browser', since: '2026-12-08T16:00:00Z', title: 'Live wires', dj: 'Wanjiru', listeners: 42});
    const table = u.pathname.replace('/rest/v1/', '');
    if ((opts.method || 'GET') === 'GET') return table in db ? reply(db[table]) : reply({message: `relation "public.${table}" does not exist`}, 404);
    if (opts.method === 'POST') return reply(JSON.parse(opts.body));
    return reply(null, 204);
  };
  const {api} = browser({supabaseUrl: 'https://proj.supabase.test', supabaseAnonKey: 'anon', relayUrl: 'https://relay.test', streamUrl: 'https://stream.test/live'}, fakeFetch);
  await ok('Supabase mode is chosen when configured', () => assert.equal(api.mode, 'supabase'));
  await ok('load maps database rows to the design shape', async () => {
    const d = await api.load();
    assert.equal(d.station.tagline, 'From the DB');
    assert.deepEqual({date: d.shows[0].date, start: d.shows[0].start, end: d.shows[0].end}, {date: '2026-12-08', start: '19:00', end: '22:00'});
    assert.equal(d.gallery[0].date, '2026-11-01');
  });
  await ok('the site still loads before the Journal table exists (migration 007)', async () => { const d = await api.load(); assert.equal(d.posts.length, 0); assert.equal(d.shows.length, 1); });
  await ok('public load asks for published rows with the anon key', () => {
    const shows = calls.find(c => c.url.includes('/rest/v1/shows'));
    assert.match(shows.url, /published=eq\.true/);
    assert.equal(shows.opts.headers.Authorization, 'Bearer anon');
  });
  await ok('a wrong password is refused', async () => { await assert.rejects(api.signIn('a@b.c', 'wrong'), /not recognised/); });
  await ok('signing in uses the session token for writes', async () => {
    await api.signIn('a@b.c', 'right');
    calls.length = 0;
    await api.save('shows', {id: 's9', title: 'T', artist: 'A', date: '2026-12-15', start: '19:00', end: '22:00', published: false});
    const post = calls[0];
    assert.match(post.url, /\/rest\/v1\/shows\?on_conflict=id$/);
    assert.equal(post.opts.headers.Authorization, 'Bearer jwt-123');
    assert.match(post.opts.headers.Prefer, /merge-duplicates/);
    const row = JSON.parse(post.opts.body)[0];
    assert.deepEqual({show_date: row.show_date, start_time: row.start_time, end_time: row.end_time}, {show_date: '2026-12-15', start_time: '19:00', end_time: '22:00'});
    assert.equal('date' in row, false);
  });
  await ok('mapping round-trips every content type', () => {
    const {toRow, fromRow} = api._map;
    const samples = {
      shows: {id: '1', title: 't', artist: 'a', date: '2026-12-08', start: '19:00', end: '22:00', tags: '', description: '', poster: '', published: true, featured: false, position: 0},
      mixes: {id: '1', title: 't', artist: 'a', date: '2026-11-24', duration: '1 hr', tags: '', artwork: '', audioUrl: 'https://m/x.mp3', published: false, position: 2, kind: 'track', artistIds: ['a1', 'a2'], description: 'notes'},
      artists: {id: '1', name: 'n', role: 'r', kind: 'DJ', location: 'l', tags: '', bio: '', photo: '', website: 'https://x', placeholder: false, published: true, position: 1},
      gallery: {id: '1', image: 'i', thumb: 't', caption: 'c', place: 'p', date: '2026-11-01', credit: 'c', published: true, position: 3},
      posts: {id: '1', title: 't', kind: 'interview', author: 'Wanjiru', date: '2026-12-09', cover: 'https://x/c.jpg', coverCredit: 'Photo: A', excerpt: 'e', body: '## Hi\n\ntext', mixIds: ['m1'], artistIds: ['a1'], published: true, position: 0},
    };
    // Plain copies: objects made inside the sandbox have a different prototype, which strict comparison counts.
    const plain = o => JSON.parse(JSON.stringify(o));
    for (const [k, v] of Object.entries(samples)) {
      const row = plain(toRow[k](v));
      if (row.start_time) { row.start_time += ':00'; row.end_time += ':00'; }   // Postgres returns times with seconds
      assert.deepEqual(plain(fromRow[k](row)), v, k);
    }
  });
  await ok('live() reads the relay status', async () => { const l = await api.live(); assert.deepEqual({live: l.live, listeners: l.listeners, streamUrl: l.streamUrl}, {live: true, listeners: 42, streamUrl: 'https://stream.test/live'}); });
  await ok('live() gives the DJ, the source and the data-saver address', async () => {
    const l = await api.live();
    assert.deepEqual({dj: l.dj, source: l.source, liteUrl: l.liteUrl}, {dj: 'Wanjiru', source: 'browser', liteUrl: 'https://stream.test/lite'});
    const last = calls.filter(c => c.url.startsWith('https://relay.test')).pop();
    assert.notEqual(last.opts.cache, 'no-store', 'status polling may use the HTTP cache');
  });
  await ok('broadcasts() lists past shows with listener numbers, newest first', async () => {
    const b = await api.broadcasts(10);
    assert.equal(b[0].peak_listeners, 61);
    const u = new URL(calls.filter(c => c.url.includes('/rest/v1/broadcasts')).pop().url);
    assert.equal(u.searchParams.get('order'), 'started_at.desc');
    assert.equal(u.searchParams.get('limit'), '10');
  });
  await ok('signing out clears the session', async () => { await api.signOut(); assert.equal(api.accessToken(), ''); });
}

console.log(`Passed ${passed} API checks.`);
