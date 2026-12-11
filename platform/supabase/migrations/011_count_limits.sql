-- 011: daily allowance per connection for the site numbers (count_hit), so nobody can inflate the visits,
-- plays and downloads in the funding report by sending counts over and over.
--
-- How: each connection (Cloudflare's cf-connecting-ip, which a visitor can't fake; x-forwarded-for only if that's
-- missing) gets up to 500 counts and 50 'visit's per Nairobi day. Past that, count_hit quietly does nothing.
-- The limits are generous on purpose: Kenyan mobile networks put many people behind one shared address.
-- No IP addresses are kept: only md5(address | day | secret), which changes every day; yesterday's rows are
-- deleted by the first count of each new day. Nobody but the database itself can read either table.
-- A request with no address at all (none seen so far) is counted without a limit, as before.
-- Safe to run twice.

create table if not exists public.hit_salt (salt text not null);
insert into public.hit_salt (salt) select gen_random_uuid()::text where not exists (select 1 from public.hit_salt);

create table if not exists public.hit_allowance (
  day date not null,
  who text not null,
  hits integer not null default 0,
  visits integer not null default 0,
  primary key (day, who)
);

alter table public.hit_salt enable row level security;
alter table public.hit_allowance enable row level security;
revoke all on public.hit_salt, public.hit_allowance from public, anon, authenticated;

create or replace function public.count_hit(p_kind text, p_key text default '') returns void
language plpgsql security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Africa/Nairobi')::date;
  h json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip text := coalesce(nullif(trim(h->>'cf-connecting-ip'), ''), nullif(trim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)), ''));
  is_visit integer := case when p_kind = 'visit' then 1 else 0 end;
  used integer;
  seen integer;
begin
  if p_kind is null or p_kind not in ('visit', 'view', 'play', 'download', 'ref', 'device') then return; end if;
  if ip is not null then
    insert into public.hit_allowance as a (day, who, hits, visits)
    values (today, md5(ip || '|' || today || '|' || (select salt from public.hit_salt limit 1)), 1, is_visit)
    on conflict (day, who) do update set hits = a.hits + 1, visits = a.visits + is_visit
    returning hits, visits into used, seen;
    if used = 1 then delete from public.hit_allowance where day < today; end if;
    if used > 500 or (is_visit = 1 and seen > 50) then return; end if;
  end if;
  insert into public.site_stats (day, kind, key, count)
  values (today, p_kind, left(coalesce(p_key, ''), 120), 1)
  on conflict (day, kind, key) do update set count = public.site_stats.count + 1;
end $$;
revoke all on function public.count_hit(text, text) from public;
grant execute on function public.count_hit(text, text) to anon, authenticated;
