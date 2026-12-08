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
