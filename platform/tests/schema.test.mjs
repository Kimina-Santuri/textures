// Runs supabase/migrations/001_textures_init.sql in PGlite (real Postgres in WebAssembly) with small stand-ins for
// Supabase's auth and storage schemas, then checks the row-level security rules as anon, a no-role user, an
// editor and an admin. Test-only dependency: npm install --prefix /private/tmp/textures-qa @electric-sql/pglite
//   node platform/tests/schema.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(process.env.TEXTURES_QA_ROOT || '/private/tmp/textures-qa', 'package.json'));
const {PGlite} = await import(require.resolve('@electric-sql/pglite'));
const sql = fs.readFileSync(path.join(here, '../supabase/migrations/001_textures_init.sql'), 'utf8');
const sql2 = fs.readFileSync(path.join(here, '../supabase/migrations/002_listener_stats.sql'), 'utf8');
const sql3 = fs.readFileSync(path.join(here, '../supabase/migrations/003_hardening.sql'), 'utf8');
const sql5 = fs.readFileSync(path.join(here, '../supabase/migrations/005_profile_email.sql'), 'utf8');
let passed = 0;
const ok = async (name, fn) => { await fn(); passed++; console.log(`ok ${name}`); };

const db = new PGlite();
// Stand-ins for what Supabase provides: auth.users/uid()/role() read from the request settings PostgREST sets.
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
`);
await ok('the setup file runs cleanly', () => db.exec(sql));
await ok('…and can be run again (safe to re-run)', () => db.exec(sql));
await ok('002 (listener numbers) runs, twice', async () => { await db.exec(sql2); await db.exec(sql2); });
await ok('003 (hardening) runs, twice', async () => { await db.exec(sql3); await db.exec(sql3); });
await ok('005 (profile email) runs, twice', async () => { await db.exec(sql5); await db.exec(sql5); });
const sql6 = fs.readFileSync(path.join(here, '../supabase/migrations/006_mix_types_artist_links.sql'), 'utf8');
const sql7 = fs.readFileSync(path.join(here, '../supabase/migrations/007_journal.sql'), 'utf8');
await ok('006 (mix types) and 007 (journal) run, twice', async () => { await db.exec(sql6); await db.exec(sql6); await db.exec(sql7); await db.exec(sql7); });
// Table privileges come from 004 (as on a real new Supabase project); only the stand-ins are granted here.
await db.exec(fs.readFileSync(path.join(here, '../supabase/migrations/004_grants.sql'), 'utf8'));
await db.exec(`grant usage on schema auth, storage to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  grant execute on all functions in schema public, auth to anon, authenticated, service_role;`);

const ids = {none: '00000000-0000-0000-0000-000000000001', editor: '00000000-0000-0000-0000-000000000002', admin: '00000000-0000-0000-0000-000000000003'};
for (const [name, id] of Object.entries(ids)) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, `${name}@example.org`]);
await ok('signing up creates a profile with no role', async () => { const r = await db.query(`select count(*)::int n, count(role)::int roles from public.profiles`); assert.deepEqual(r.rows[0], {n: 3, roles: 0}); });
await db.exec(`update public.profiles set role = 'editor' where id = '${ids.editor}'; update public.profiles set role = 'admin' where id = '${ids.admin}';
  insert into public.shows (id, title, show_date, published) values ('pub', 'Published', '2026-12-08', true), ('draft', 'Draft', '2026-12-15', false);`);

// Act as someone: switch role and set the claims PostgREST would set from their access token.
async function as(who, fn) {
  const sub = who === 'anon' ? '' : ids[who];
  await db.exec(`set role ${who === 'anon' ? 'anon' : 'authenticated'}; select set_config('request.jwt.claim.sub', '${sub}', false); select set_config('request.jwt.claim.role', '${who === 'anon' ? 'anon' : 'authenticated'}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claim.role', '', false);`); }
}
const titles = async () => (await db.query(`select id from public.shows order by id`)).rows.map(r => r.id);

await ok('the public sees published shows only', () => as('anon', async () => assert.deepEqual(await titles(), ['pub'])));
await ok('the public can read the station', () => as('anon', async () => assert.equal((await db.query(`select count(*)::int n from public.station`)).rows[0].n, 1)));
await ok('the public cannot add shows', () => as('anon', async () => { await assert.rejects(db.query(`insert into public.shows (title, show_date) values ('x', '2026-12-22')`), /permission denied|row-level security/); }));
await ok('a signed-up user without a role is treated like the public', () => as('none', async () => {
  assert.deepEqual(await titles(), ['pub']);
  await assert.rejects(db.query(`insert into public.shows (title, show_date) values ('x', '2026-12-22')`), /row-level security/);
}));
await ok('an editor sees drafts and can add, edit and remove', () => as('editor', async () => {
  assert.deepEqual(await titles(), ['draft', 'pub']);
  await db.query(`insert into public.gallery (id, image, caption) values ('g1', 'i.jpg', 'c')`);
  await db.query(`update public.shows set title = 'Edited' where id = 'draft'`);
  await db.query(`delete from public.gallery where id = 'g1'`);
  assert.equal((await db.query(`select title from public.shows where id = 'draft'`)).rows[0].title, 'Edited');
}));
await ok('an editor cannot promote themselves', () => as('editor', async () => { await assert.rejects(db.query(`update public.profiles set role = 'admin' where id = '${ids.editor}'`), /Only an admin/); }));
await ok('an editor can change their own display name', () => as('editor', async () => { await db.query(`update public.profiles set display_name = 'Ed' where id = '${ids.editor}'`); }));
await ok('an editor cannot see or change other people’s profiles', () => as('editor', async () => {
  assert.equal((await db.query(`select count(*)::int n from public.profiles`)).rows[0].n, 1);
  const r = await db.query(`update public.profiles set display_name = 'x' where id = '${ids.admin}'`);
  assert.equal(r.affectedRows, 0);
}));
await ok('an admin can grant a role', () => as('admin', async () => { await db.query(`update public.profiles set role = 'broadcaster' where id = '${ids.none}'`); }));
await ok('the broadcaster role counts as staff and may broadcast', () => as('none', async () => {
  const r = (await db.query(`select public.is_staff() staff, public.can_broadcast() live`)).rows[0];
  assert.deepEqual(r, {staff: true, live: true});
}));
await ok('the broadcast log is staff-only', async () => {
  await db.query(`insert into public.broadcasts (title) values ('Test')`);
  await as('anon', async () => assert.rejects(db.query(`select count(*)::int n from public.broadcasts`), /permission denied/));
  await as('editor', async () => assert.equal((await db.query(`select count(*)::int n from public.broadcasts`)).rows[0].n, 1));
});
await ok('only one featured show at a time', async () => {
  await db.query(`update public.shows set featured = true where id = 'pub'`);
  await assert.rejects(db.query(`update public.shows set featured = true where id = 'draft'`), /duplicate key/);
});
await ok('a show must end after it starts', async () => { await assert.rejects(db.query(`insert into public.shows (title, show_date, start_time, end_time) values ('x', '2026-12-22', '22:00', '19:00')`), /check constraint/); });
await ok('artist websites must be http(s)', async () => { await assert.rejects(db.query(`insert into public.artists (name, website) values ('x', 'javascript:alert(1)')`), /check constraint/); });
await ok('the images bucket exists and is public', async () => { const r = await db.query(`select public, file_size_limit from storage.buckets where id = 'images'`); assert.deepEqual(r.rows[0], {public: true, file_size_limit: 4194304}); });
await ok('only staff can upload images', async () => {
  await as('anon', async () => { await assert.rejects(db.query(`insert into storage.objects (bucket_id, name) values ('images', 'a.jpg')`), /row-level security/); });
  await as('editor', async () => { await db.query(`insert into storage.objects (bucket_id, name) values ('images', 'a.jpg')`); });
});

await ok('broadcasts keep listener numbers and the source; bad values are refused', async () => {
  await db.query(`insert into public.broadcasts (title, source, peak_listeners, avg_listeners) values ('BUTT show', 'butt', 61, 38)`);
  const r = await db.query(`select source, peak_listeners, avg_listeners from public.broadcasts where title = 'BUTT show'`);
  assert.deepEqual(r.rows[0], {source: 'butt', peak_listeners: 61, avg_listeners: 38});
  assert.equal((await db.query(`select source from public.broadcasts where title = 'Test'`)).rows[0].source, 'browser');
  await assert.rejects(db.query(`insert into public.broadcasts (source) values ('radio')`));
  await assert.rejects(db.query(`insert into public.broadcasts (peak_listeners) values (-1)`));
});
await ok('profiles carry the sign-in email; people can\'t change it or their role', async () => {
  assert.equal((await db.query(`select email from public.profiles where id = '${ids.editor}'`)).rows[0].email, 'editor@example.org');
  await as('editor', async () => {
    await db.query(`update public.profiles set display_name = 'Ed' where id = '${ids.editor}'`);
    await assert.rejects(db.query(`update public.profiles set email = 'boss@example.org' where id = '${ids.editor}'`), /can't be changed|can''t/);
  });
});
await ok('journal: the public reads published pieces only; staff write; bad kinds refused', async () => {
  await as('editor', async () => {
    await db.query(`insert into public.posts (id, title, kind, body, published) values ('p1', 'Live', 'interview', 'Hello', true), ('p2', 'Draft', 'article', '', false)`);
    assert.equal((await db.query(`select count(*)::int n from public.posts`)).rows[0].n, 2);
  });
  await as('anon', async () => {
    assert.deepEqual((await db.query(`select id from public.posts`)).rows.map(r => r.id), ['p1']);
    await assert.rejects(db.query(`insert into public.posts (title) values ('x')`), /permission denied|row-level security/);
  });
  await as('anon', async () => { await assert.rejects(db.query(`update public.posts set title = 'x' where id = 'p1'`), /permission denied/); });
  await assert.rejects(db.query(`insert into public.posts (title, kind) values ('x', 'gossip')`), /check constraint/);
});
const sql8 = fs.readFileSync(path.join(here, '../supabase/migrations/008_stats.sql'), 'utf8');
await ok('008 (site numbers) runs, twice', async () => { await db.exec(sql8); await db.exec(sql8); });
await ok('site numbers: browsers add counts but can\'t read them; only staff read; only the server writes peaks', async () => {
  await as('anon', async () => {
    await db.query(`select public.count_hit('view', 'home')`); await db.query(`select public.count_hit('view', 'home')`);
    await db.query(`select public.count_hit('nonsense', 'x')`);
    await assert.rejects(db.query(`select count(*) from public.site_stats`), /permission denied/);
    await assert.rejects(db.query(`insert into public.site_stats (day, kind, key, count) values (current_date, 'view', 'home', 999)`), /permission denied/);
    await assert.rejects(db.query(`select public.listener_peak(500)`), /permission denied/);
  });
  await as('editor', async () => {
    const r = (await db.query(`select kind, key, count from public.site_stats`)).rows;
    assert.deepEqual(r, [{kind: 'view', key: 'home', count: 2}]);
    await assert.rejects(db.query(`update public.site_stats set count = 0`), /permission denied/);
  });
  await db.exec(`set role service_role`);
  try { await db.query(`select public.listener_peak(7)`); await db.query(`select public.listener_peak(3)`); } finally { await db.exec('reset role'); }
  assert.equal((await db.query(`select count from public.site_stats where kind = 'peak'`)).rows[0].count, 7);
});
const sql10 = fs.readFileSync(path.join(here, '../supabase/migrations/010_cloudflare_daily.sql'), 'utf8');
await ok('010 (Cloudflare numbers) runs, twice', async () => { await db.exec(sql10); await db.exec(sql10); });
await ok('Cloudflare numbers: only the server writes, only staff read', async () => {
  await db.exec(`set role service_role`);
  try { await db.query(`insert into public.cf_daily (day, requests, uniques, countries) values ('2026-12-08', 3018, 283, '{"KE":1812}') on conflict (day) do update set uniques = excluded.uniques`); } finally { await db.exec('reset role'); }
  await as('anon', async () => { await assert.rejects(db.query(`select count(*) from public.cf_daily`), /permission denied/); });
  await as('editor', async () => {
    assert.equal((await db.query(`select uniques from public.cf_daily`)).rows[0].uniques, 283);
    await assert.rejects(db.query(`insert into public.cf_daily (day) values ('2026-12-09')`), /permission denied|row-level security/);
  });
});
const sql11 = fs.readFileSync(path.join(here, '../supabase/migrations/011_count_limits.sql'), 'utf8');
await ok('011 (count limits) runs, twice', async () => { await db.exec(sql11); await db.exec(sql11); });
await ok('count limits: 500 counts and 50 visits per connection a day; others unaffected; nothing readable', async () => {
  const from = ip => db.exec(`select set_config('request.headers', '${JSON.stringify(ip ? {'cf-connecting-ip': ip, 'x-forwarded-for': '9.9.9.9'} : {})}', false)`);
  const count = async (kind, key) => (await db.query(`select coalesce(sum(count), 0)::int n from public.site_stats where kind = $1 and key = $2`, [kind, key])).rows[0].n;
  await as('anon', async () => {
    await from('203.0.113.7');
    for (let i = 0; i < 60; i++) await db.query(`select public.count_hit('visit', 'limit-test')`);
    for (let i = 0; i < 460; i++) await db.query(`select public.count_hit('play', 'limit-test')`);
    await from('198.51.100.2');  // someone else on another connection still counts
    await db.query(`select public.count_hit('visit', 'limit-test')`); await db.query(`select public.count_hit('play', 'limit-test')`);
    await from(null);            // no address: counted as before
    await db.query(`select public.count_hit('play', 'limit-test')`);
    await assert.rejects(db.query(`select count(*) from public.hit_allowance`), /permission denied/);
    await assert.rejects(db.query(`select salt from public.hit_salt`), /permission denied/);
  });
  await from(null);
  assert.equal(await count('visit', 'limit-test'), 51);   // 50 from the first connection + 1 from the second
  assert.equal(await count('play', 'limit-test'), 442);   // the 60 visit attempts used 60 of the 500, so 440 plays; + 1 + 1
  const kept = (await db.query(`select who from public.hit_allowance`)).rows.map(r => r.who);
  assert.ok(kept.length === 2 && kept.every(w => /^[0-9a-f]{32}$/.test(w) && !w.includes('203')), 'only scrambled codes are kept');
  await as('editor', async () => { await assert.rejects(db.query(`select count(*) from public.hit_allowance`), /permission denied/); });
});
console.log(`Passed ${passed} database checks.`);
await db.close();
