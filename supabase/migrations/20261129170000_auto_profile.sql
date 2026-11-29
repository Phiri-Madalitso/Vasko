-- Added by hand in the dashboard on 29 Nov and recorded here so the repo matches the database
-- (create or replace: it already exists there). Every new auth user we create gets a 'kunde'
-- profile without an address, so they cannot book until admin adds their postal code.
-- Anonymous sign-ins get nothing, and the name never comes from user-controlled metadata.
-- Self sign-up stays disabled (ADR 0004).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;
  insert into public.profiles (id, role, display_name)
  values (new.id, 'kunde', 'Ny kunde')
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
