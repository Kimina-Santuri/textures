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
