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
