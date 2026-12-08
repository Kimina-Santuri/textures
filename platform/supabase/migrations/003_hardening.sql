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
