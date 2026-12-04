-- Driver stops: coordinates on profiles, and two RPCs for the driver screens.
-- Mirrors sjafor/index.html from MS-V1-SjaforSide. Change both together.

-- Coordinates stored on the customer's profile.
-- Pilot: set manually by admin for the ~50 customers (no geocoding service yet).
alter table public.profiles
  add column lat numeric(9, 6),
  add column lng numeric(9, 6);

-- Customers and admin can update their own coordinates (or the admin can set them).
grant update (lat, lng) on public.profiles to authenticated;

-- All active orders assigned to the calling driver, ordered by pickup slot.
-- Returns future stops too so the driver can plan ahead; isToday / isLater are
-- computed client-side from the slot timestamps.
-- SECURITY DEFINER so the join through profiles bypasses the driver's RLS while
-- still scoping to auth.uid() for the driver_id check.
create function public.today_stops()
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
    p.display_name  as customer_name,
    p.address_line,
    p.postal_code,
    p.phone,
    p.lat,
    p.lng,
    pu.starts_at    as pickup_starts_at,
    pu.ends_at      as pickup_ends_at,
    de.starts_at    as delivery_starts_at,
    de.ends_at      as delivery_ends_at
  from public.orders o
  join public.profiles p   on p.id  = o.customer_id
  join public.time_slots pu on pu.id = o.pickup_slot_id
  join public.time_slots de on de.id = o.delivery_slot_id
  where o.driver_id = auth.uid()
    and o.status not in ('levert', 'avbrutt')
  order by pu.starts_at
$$;

-- Status history for a single stop. Scoped to the assigned driver and admin so a
-- driver cannot fish for history on orders not theirs.
create function public.stop_events(p_order_id uuid)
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
    and (o.driver_id = auth.uid() or public.my_role() = 'admin')
  order by e.changed_at, e.id
$$;

revoke execute on function public.today_stops(), public.stop_events(uuid) from public, anon;
grant execute on function public.today_stops(), public.stop_events(uuid) to authenticated;
