-- Textures: each staff profile shows the sign-in email, so an admin knows who they're giving a role to.
-- The email comes from Supabase Auth (verified there), never from what the person types. Safe to run twice.
alter table public.profiles add column if not exists email text not null default '';
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is distinct from u.email;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''), coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- People may edit their own display name, but not their role (admins only) or email (Auth only).
create or replace function public.guard_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'Only an admin can change staff roles.';
    end if;
    if new.email is distinct from old.email then
      raise exception 'The email comes from the sign-in account and can''t be changed here';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_role() from public, anon, authenticated;
