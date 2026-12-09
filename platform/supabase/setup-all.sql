-- Textures: content, staff roles and broadcasts. Run once in the Supabase SQL editor of Textures' OWN project
-- (never another project's). Safe to read top to bottom; nothing here touches other schemas' data.
--
-- Roles (profiles.role):
--   null         signed up but no access yet (an admin must assign a role)
--   editor       edit shows, mixes, artists, gallery, station
--   broadcaster  everything an editor can, plus Go live
--   admin        everything, plus assign roles and stop someone else's broadcast
-- The public (anon) reads only published content.

-- gen_random_uuid() is built into Postgres 13+; no extension needed.

-- ---------------------------------------------------------------------------
-- Staff profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text check (role in ('editor', 'broadcaster', 'admin')),
  created_at timestamptz not null default now()
);

-- New sign-ups get a profile with no role (no access until an admin grants one).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;
create or replace function public.is_staff() returns boolean language sql stable as $$ select public.staff_role() is not null $$;
create or replace function public.can_broadcast() returns boolean language sql stable as $$ select public.staff_role() in ('broadcaster', 'admin') $$;
create or replace function public.is_admin() returns boolean language sql stable as $$ select public.staff_role() = 'admin' $$;

-- ---------------------------------------------------------------------------
-- Content (columns match platform/web/textures-api.js)
create table if not exists public.station (
  id int primary key default 1 check (id = 1),
  tagline text not null default '',
  intro text not null default '',
  hours text not null default 'Every Tuesday · 19:00–22:00 EAT',
  live boolean not null default false,          -- set by the relay while someone broadcasts
  updated_at timestamptz not null default now()
);
insert into public.station (id) values (1) on conflict (id) do nothing;

create table if not exists public.shows (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  artist text not null default '',
  show_date date not null,
  start_time time not null default '19:00',
  end_time time not null default '22:00',
  tags text not null default '',
  description text not null default '',
  poster text not null default '',
  published boolean not null default false,
  featured boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
-- Only one featured show at a time.
create unique index if not exists shows_one_featured on public.shows (featured) where featured;

create table if not exists public.mixes (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  artist text not null default '',
  mix_date date not null default current_date,
  duration text not null default '',
  tags text not null default '',
  artwork text not null default '',
  audio_url text not null default '',            -- R2 address of the recording
  published boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.artists (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  role text not null default '',
  kind text not null default '',
  location text not null default '',
  tags text not null default '',
  bio text not null default '',
  photo text not null default '',
  website text not null default '' check (website = '' or website ~* '^https?://'),
  placeholder boolean not null default false,
  published boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id text primary key default gen_random_uuid()::text,
  image text not null,
  thumb text not null default '',
  caption text not null,
  place text not null default '',
  photo_date date,
  credit text not null default '',
  published boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);

-- Broadcast log (written by the relay with the service key; staff can read it).
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  started_by uuid references auth.users(id) on delete set null,
  title text not null default '',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  recording_url text not null default '',
  mix_id text references public.mixes(id) on delete set null,
  status text not null default 'live' check (status in ('live', 'ended', 'failed', 'stopped'))
);

-- Keep updated_at current.
create or replace function public.touch() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['station', 'shows', 'mixes', 'artists', 'gallery'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s; create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch();', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row-level security
alter table public.profiles enable row level security;
alter table public.station enable row level security;
alter table public.shows enable row level security;
alter table public.mixes enable row level security;
alter table public.artists enable row level security;
alter table public.gallery enable row level security;
alter table public.broadcasts enable row level security;

-- Profiles: you see your own; admins see and manage everyone's role.
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists profiles_self_name on public.profiles;
-- People may change their own display name; only admins (or the service key) may change a role.
create policy profiles_self_name on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create or replace function public.guard_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Only an admin can change staff roles.';
  end if;
  return new;
end $$;
drop trigger if exists guard_role on public.profiles;
create trigger guard_role before update on public.profiles for each row execute function public.guard_role();

-- Station: anyone reads; staff edit (the relay flips "live" with the service key, which bypasses RLS).
drop policy if exists station_read on public.station;
create policy station_read on public.station for select using (true);
drop policy if exists station_staff on public.station;
create policy station_staff on public.station for update using (public.is_staff()) with check (public.is_staff());

-- Content tables: public reads published rows; staff read and write everything.
do $$ declare t text; begin
  foreach t in array array['shows', 'mixes', 'artists', 'gallery'] loop
    execute format('drop policy if exists %1$s_public on public.%1$s; create policy %1$s_public on public.%1$s for select using (published or public.is_staff());', t);
    execute format('drop policy if exists %1$s_staff_insert on public.%1$s; create policy %1$s_staff_insert on public.%1$s for insert with check (public.is_staff());', t);
    execute format('drop policy if exists %1$s_staff_update on public.%1$s; create policy %1$s_staff_update on public.%1$s for update using (public.is_staff()) with check (public.is_staff());', t);
    execute format('drop policy if exists %1$s_staff_delete on public.%1$s; create policy %1$s_staff_delete on public.%1$s for delete using (public.is_staff());', t);
  end loop;
end $$;

drop policy if exists broadcasts_staff on public.broadcasts;
create policy broadcasts_staff on public.broadcasts for select using (public.is_staff());

-- ---------------------------------------------------------------------------
-- Image storage (posters, artist photos, gallery): public read, staff upload/replace/delete.
-- Audio recordings go to Cloudflare R2 (no egress fees), not here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists images_staff_insert on storage.objects;
create policy images_staff_insert on storage.objects for insert with check (bucket_id = 'images' and public.is_staff());
drop policy if exists images_staff_update on storage.objects;
create policy images_staff_update on storage.objects for update using (bucket_id = 'images' and public.is_staff());
drop policy if exists images_staff_delete on storage.objects;
create policy images_staff_delete on storage.objects for delete using (bucket_id = 'images' and public.is_staff());

-- First admin: after you sign up on the site, run (with your email):
--   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.org');

-- ===== 002 =====
-- Textures: listener numbers per show, and shows sent with BUTT. Run once in the SQL editor after 001.
-- Safe to run twice. The relay fills these in; staff read them (broadcasts are staff-only, see 001).
alter table public.broadcasts add column if not exists peak_listeners integer not null default 0 check (peak_listeners >= 0);
alter table public.broadcasts add column if not exists avg_listeners integer not null default 0 check (avg_listeners >= 0);
-- How the show reached the stream: Go live in the editor ('browser') or BUTT straight to Icecast ('butt').
alter table public.broadcasts add column if not exists source text not null default 'browser';
do $$ begin
  alter table public.broadcasts add constraint broadcasts_source_check check (source in ('browser', 'butt'));
exception when duplicate_object then null; end $$;
create index if not exists broadcasts_started_at on public.broadcasts (started_at desc);

-- ===== 003 =====
-- Textures: tidy-ups from Supabase's security check (Advisors), 2026-12-08. Safe to run twice.
-- 1. Fixed search_path on the helper functions, so they can't be pointed at look-alike objects.
alter function public.is_staff() set search_path = public;
alter function public.can_broadcast() set search_path = public;
alter function public.is_admin() set search_path = public;
alter function public.touch() set search_path = public;
-- 2. Trigger functions aren't meant to be called through the API (/rest/v1/rpc/...); only their triggers use them.
revoke execute on function public.guard_role() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
-- public.staff_role() stays callable on purpose: the access rules use it, and it only returns the caller's own role.

-- ===== 004 =====
-- Textures: table privileges for the website's roles. Newer Supabase projects don't grant these automatically to
-- tables made in the SQL editor, so without this every request was refused ("permission denied"), even where the
-- row-level security rules from 001 allow it. The rules still decide which rows each person may see or change.
-- Safe to run twice.
grant usage on schema public to anon, authenticated, service_role;
-- Visitors: read the public content (RLS shows only published rows).
grant select on public.station, public.shows, public.mixes, public.artists, public.gallery to anon;
-- Signed-in people: content (RLS: staff only for changes), their profile, the broadcast log (RLS: staff only).
grant select, insert, update, delete on public.shows, public.mixes, public.artists, public.gallery to authenticated;
grant select, update on public.station to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.broadcasts to authenticated;
-- The relay's service key.
grant all on all tables in schema public to service_role;
-- Helper functions the access rules call.
grant execute on function public.staff_role(), public.is_staff(), public.can_broadcast(), public.is_admin() to anon, authenticated;

-- ===== 005 =====
-- Textures: each staff profile shows the sign-in email, so an admin knows who they're giving a role to.
-- The email comes from Supabase Auth (verified there), never from what the person types. Safe to run twice.
alter table public.profiles add column if not exists email text not null default '';
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''), coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- People may edit their own display name, but not their role (admins only) or email (Auth only).
create or replace function public.guard_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'Only an admin can change staff roles.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'The email comes from the sign-in account and can''t be changed here';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_role() from public, anon, authenticated;

-- ===== 006 =====
-- Textures: songs as well as mixes, and links from each song or mix to artist profiles. Safe to run twice.
--   kind        'mix' (a show recording or DJ mix) or 'track' (a song)
--   artist_ids  the artist profiles it belongs to (shown on each artist's page); `artist` stays as the display text
--   description optional notes (tracklist, credits)
alter table public.mixes add column if not exists kind text not null default 'mix';
alter table public.mixes add column if not exists artist_ids text[] not null default '{}';
alter table public.mixes add column if not exists description text not null default '';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'mixes_kind_check') then
    alter table public.mixes add constraint mixes_kind_check check (kind in ('mix', 'track'));
  end if;
end $$;
create index if not exists mixes_artist_ids_idx on public.mixes using gin (artist_ids);

-- ===== 007 =====
-- Textures: the Journal (editorial). Articles, interviews, reviews, show notes and news, written by staff in the
-- editor and read by everyone once published. Safe to run twice.
--   kind          article | interview | review | notes (show notes) | news
--   author        who wrote it (display text)
--   cover         cover image address (Supabase images bucket), cover_credit its photo credit
--   excerpt       one or two lines for the list and link previews
--   body          the text, in a small plain-text format (paragraphs, ## headings, > quotes, **bold**, *italic*,
--                 [links](https://…), ![caption](image address) on its own line, - lists); the site renders it safely
--   mix_ids       mixes or tracks played at the end of the piece
--   artist_ids    artist profiles it's about (linked from the piece)
create table if not exists public.posts (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  kind text not null default 'article' check (kind in ('article', 'interview', 'review', 'notes', 'news')),
  author text not null default '',
  post_date date not null default current_date,
  cover text not null default '',
  cover_credit text not null default '',
  excerpt text not null default '' check (char_length(excerpt) <= 600),
  body text not null default '' check (char_length(body) <= 100000),
  mix_ids text[] not null default '{}',
  artist_ids text[] not null default '{}',
  published boolean not null default false,
  position int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists posts_date_idx on public.posts (post_date desc);
create index if not exists posts_artist_ids_idx on public.posts using gin (artist_ids);

drop trigger if exists touch_posts on public.posts;
create trigger touch_posts before update on public.posts for each row execute function public.touch();

-- Same rules as the other content: the public reads published pieces; staff read and write everything.
alter table public.posts enable row level security;
drop policy if exists posts_public on public.posts;
create policy posts_public on public.posts for select using (published or public.is_staff());
drop policy if exists posts_staff_insert on public.posts;
create policy posts_staff_insert on public.posts for insert with check (public.is_staff());
drop policy if exists posts_staff_update on public.posts;
create policy posts_staff_update on public.posts for update using (public.is_staff()) with check (public.is_staff());
drop policy if exists posts_staff_delete on public.posts;
create policy posts_staff_delete on public.posts for delete using (public.is_staff());

grant select on public.posts to anon;
grant select, insert, update, delete on public.posts to authenticated;

-- ===== 008 =====
-- Textures: simple, privacy-friendly site numbers for the editor's Overview tab. Run once in the SQL editor after 007.
-- Only daily totals are kept: no cookies, no IP addresses, no ids. One row per (day, kind, key) with a count.
--   visit     key ''                 a browser's first page of the day (rough "visitors")
--   view      key page name          every page opened ('home', 'mixes', 'journal:<id>' …)
--   play      key 'live' | 'offair' | 'mix:<id>'   someone pressed play
--   download  key 'mix:<id>'         a mix download
--   ref       key site name          where a visit came from ('direct', 'instagram.com' …)
--   device    key 'phone' | 'computer'
--   peak      key hour '00'–'23' (Nairobi time)   most listeners on the stream in that hour (written by the radio server)

create table if not exists public.site_stats (
  day date not null,
  kind text not null check (kind in ('visit', 'view', 'play', 'download', 'ref', 'device', 'peak')),
  key text not null default '' check (char_length(key) <= 120),
  count integer not null default 0 check (count >= 0),
  primary key (day, kind, key)
);
create index if not exists site_stats_day on public.site_stats (day desc);

alter table public.site_stats enable row level security;
drop policy if exists "staff read site stats" on public.site_stats;
create policy "staff read site stats" on public.site_stats for select to authenticated using (public.is_staff());
revoke all on public.site_stats from anon, authenticated;
grant select on public.site_stats to authenticated;
-- The radio server's key keeps a daily copy (relay/export-stats.mjs); 009 adds this for projects that ran 008 first.
grant select on public.site_stats to service_role;

-- Listeners' browsers add one to a count (they can't read or change anything else).
create or replace function public.count_hit(p_kind text, p_key text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind is null or p_kind not in ('visit', 'view', 'play', 'download', 'ref', 'device') then return; end if;
  insert into public.site_stats (day, kind, key, count)
  values ((now() at time zone 'Africa/Nairobi')::date, p_kind, left(coalesce(p_key, ''), 120), 1)
  on conflict (day, kind, key) do update set count = public.site_stats.count + 1;
end $$;
revoke all on function public.count_hit(text, text) from public;
grant execute on function public.count_hit(text, text) to anon, authenticated;

-- The radio server (service key only) records the most listeners seen in the current hour.
create or replace function public.listener_peak(p_count integer) returns void
language plpgsql security definer set search_path = public as $$
declare t timestamp := now() at time zone 'Africa/Nairobi';
begin
  if p_count is null or p_count < 0 then return; end if;
  insert into public.site_stats (day, kind, key, count) values (t::date, 'peak', to_char(t, 'HH24'), p_count)
  on conflict (day, kind, key) do update set count = greatest(public.site_stats.count, excluded.count);
end $$;
revoke all on function public.listener_peak(integer) from public, anon, authenticated;
grant execute on function public.listener_peak(integer) to service_role;

-- ===== 009 =====
-- Textures: let the radio server's key read the site numbers, for its daily copy (relay/export-stats.mjs).
-- Run once in the SQL editor after 008. Safe to run twice. (Visitors still can't read them; staff read as before.)
grant select on public.site_stats to service_role;

-- ===== 010 =====
-- Textures: Cloudflare's own daily numbers for textures.co.ke (the website; the stream and relay are DNS-only and
-- not counted), copied every hour by the radio server (relay/cf-stats.mjs) so the history outlives Cloudflare's
-- one-year window. Staff read them on the editor's Overview. Run once in the SQL editor after 009. Safe to run twice.
create table if not exists public.cf_daily (
  day date primary key,               -- UTC day (Cloudflare's days)
  requests bigint not null default 0,
  page_views bigint not null default 0,
  uniques bigint not null default 0,  -- Cloudflare's unique visitors that day (includes bots and crawlers)
  bytes bigint not null default 0,
  cached bigint not null default 0,
  threats bigint not null default 0,
  countries jsonb not null default '{}'::jsonb,  -- {"KE": requests, …}
  updated_at timestamptz not null default now()
);
alter table public.cf_daily enable row level security;
drop policy if exists cf_daily_staff_read on public.cf_daily;
create policy cf_daily_staff_read on public.cf_daily for select using (public.is_staff());
revoke all on public.cf_daily from anon;
grant select on public.cf_daily to authenticated;
grant select, insert, update on public.cf_daily to service_role;
