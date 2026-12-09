-- Textures: let the radio server's key read the site numbers, for its daily copy (relay/export-stats.mjs).
-- Run once in the SQL editor after 008. Safe to run twice. (Visitors still can't read them; staff read as before.)
grant select on public.site_stats to service_role;
