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
