-- Only admin sets a customer's postal code.
--
-- my_area() reads the caller's postal code, and the area decides which slots a customer sees and
-- may book. With update rights on postal_code a customer could move themselves into another area.
-- Customers still correct their name, street address and phone themselves; a move to a new
-- postal code goes through us, and admin sets it in the Supabase dashboard (service role).
--
-- Revert: grant update (postal_code) on public.profiles to authenticated. No data changes.

revoke update (postal_code) on public.profiles from authenticated;
