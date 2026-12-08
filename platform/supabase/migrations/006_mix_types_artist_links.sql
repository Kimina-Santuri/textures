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
