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
