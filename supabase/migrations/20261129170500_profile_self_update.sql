-- Added by hand in the dashboard on 29 Nov and recorded here so the repo matches the database.
-- Customers may correct their own name, address, postal code and phone, never their role.

grant update (display_name, address_line, postal_code, phone) on public.profiles to authenticated;

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
