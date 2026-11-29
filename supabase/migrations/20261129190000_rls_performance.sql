-- Supabase performance advisor, 29 Nov:
-- * auth.uid() in a policy is re-evaluated for every row. Wrapped in (select ...) it runs once
--   per query. Same rules, same tests, only faster as tables grow.
-- * Two foreign keys without a covering index.

drop policy profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy profiles_select_driver on public.profiles;
create policy profiles_select_driver on public.profiles
  for select to authenticated using (
    (select public.my_role()) = 'sjafor'
    and exists (
      select 1
      from public.orders o
      join public.time_slots t on t.id in (o.pickup_slot_id, o.delivery_slot_id)
      where o.customer_id = profiles.id
        and o.driver_id = (select auth.uid())
        and o.status not in ('levert', 'avbrutt')
        and (t.starts_at at time zone 'Europe/Oslo')::date = (now() at time zone 'Europe/Oslo')::date
    )
  );

drop policy orders_customer_select on public.orders;
create policy orders_customer_select on public.orders
  for select to authenticated using (customer_id = (select auth.uid()));

drop policy orders_customer_insert on public.orders;
create policy orders_customer_insert on public.orders
  for insert to authenticated
  with check ((select public.my_role()) = 'kunde' and customer_id = (select auth.uid()));

drop policy orders_driver_select on public.orders;
create policy orders_driver_select on public.orders
  for select to authenticated using ((select public.my_role()) = 'sjafor' and driver_id = (select auth.uid()));

drop policy push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create index order_status_events_changed_by_idx on public.order_status_events (changed_by);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);
