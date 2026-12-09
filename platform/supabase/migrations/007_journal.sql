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
