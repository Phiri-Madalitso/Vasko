-- Driver stops: personal data only for today's stops, and admins can drive.
--
-- 1. today_stops() is SECURITY DEFINER and bypassed profiles_select_driver, so it returned name,
--    address, phone and coordinates for every future stop. sikkerhet.md §1 allows them only for
--    stops on the driver's route today. The same rule as the RLS policy now applies: a stop is
--    "today" when its pickup or delivery slot starts today in Europe/Oslo. Postal code stays, for
--    planning (sikkerhet.md: unencrypted when needed by routing).
-- 2. Coordinates are set by admin in the dashboard; no user updates them through the API.
-- 3. In the pilot the founders are both admin and driver, so an admin can be assigned an order.
--    Admins already read every order and profile, so this widens nothing today. A pilot exception:
--    sikkerhet.md §1 lets drivers see door codes but never admins. If a door code or delivery note
--    is ever added to today_stops(), it must be null when my_role() = 'admin'.
-- 4. stop_events() gets the same role check as today_stops().
--
-- Revert: restore today_stops(), stop_events() and validate_order_update() from 20261129200000 and
-- 20261129120000, and grant update (lat, lng) on public.profiles to authenticated. No data changes.

create or replace function public.today_stops()
returns table (
  id uuid,
  status public.order_status,
  customer_name text,
  address_line text,
  postal_code text,
  phone text,
  lat numeric,
  lng numeric,
  pickup_starts_at timestamptz,
  pickup_ends_at timestamptz,
  delivery_starts_at timestamptz,
  delivery_ends_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.id,
    o.status,
    case when d.is_today then p.display_name end,
    case when d.is_today then p.address_line end,
    p.postal_code,
    case when d.is_today then p.phone end,
    case when d.is_today then p.lat end,
    case when d.is_today then p.lng end,
    pu.starts_at,
    pu.ends_at,
    de.starts_at,
    de.ends_at
  from public.orders o
  join public.profiles p    on p.id  = o.customer_id
  join public.time_slots pu on pu.id = o.pickup_slot_id
  join public.time_slots de on de.id = o.delivery_slot_id
  cross join lateral (
    select (now() at time zone 'Europe/Oslo')::date in (
      (pu.starts_at at time zone 'Europe/Oslo')::date,
      (de.starts_at at time zone 'Europe/Oslo')::date
    ) as is_today
  ) d
  where o.driver_id = auth.uid()
    and public.my_role() in ('sjafor', 'admin')
    and o.status not in ('levert', 'avbrutt')
  order by pu.starts_at
$$;

revoke update (lat, lng) on public.profiles from authenticated;

create or replace function public.validate_order_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only admin can update orders directly (RLS). Drivers and admins (who also drive in the pilot)
  -- can be assigned; customers cannot.
  if new.driver_id is not null and new.driver_id is distinct from old.driver_id
    and not exists (select 1 from public.profiles where id = new.driver_id and role in ('sjafor', 'admin')) then
    raise exception 'assignee_not_driver';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.stop_events(p_order_id uuid)
returns table (
  status public.order_status,
  changed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.status, e.changed_at
  from public.order_status_events e
  join public.orders o on o.id = e.order_id
  where e.order_id = p_order_id
    and (
      (o.driver_id = auth.uid() and public.my_role() in ('sjafor', 'admin'))
      or public.my_role() = 'admin'
    )
  order by e.changed_at, e.id
$$;
