-- Admin overview and order list.
--
-- The work happens in Postgres so the admin screens never load every order into the browser:
-- counts are aggregated here, and the order list is filtered and paged by keyset
-- (pickup start, id), which stays fast as the table grows and never skips or repeats rows.
--
-- SECURITY INVOKER on purpose: the existing admin RLS policies still apply, and each function
-- also checks the role, so drivers and customers get no rows (and no hint that anything exists).
-- Assigning a driver, setting a status and cancelling reuse what exists: orders.driver_id
-- (admin RLS + validate_order_update) and set_order_status(), which frees the slots on cancel.
--
-- Data minimisation: the list has name and postal code only. Address and phone come from
-- admin_order() for one order at a time. There is no door code in the schema, and admins must
-- never see one (sikkerhet.md §1).
--
-- Also: a delivered or cancelled order keeps its driver (validate_order_update), so history stays true.
--
-- Revert: drop the four functions and the indexes, and restore validate_order_update() from
-- 20261204233000. No data changes.

-- Counts for one day in Oslo (default today).
create function public.admin_day_counts(p_day date default null)
returns table (pickups integer, deliveries integer, unassigned integer, open_orders integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with d as (select coalesce(p_day, (now() at time zone 'Europe/Oslo')::date) as day)
  select
    (select count(*)::integer from public.orders o
       join public.time_slots t on t.id = o.pickup_slot_id, d
       where o.status <> 'avbrutt' and (t.starts_at at time zone 'Europe/Oslo')::date = d.day),
    (select count(*)::integer from public.orders o
       join public.time_slots t on t.id = o.delivery_slot_id, d
       where o.status <> 'avbrutt' and (t.starts_at at time zone 'Europe/Oslo')::date = d.day),
    (select count(*)::integer from public.orders o
       where o.driver_id is null and o.status not in ('levert', 'avbrutt')),
    (select count(*)::integer from public.orders o
       where o.status not in ('levert', 'avbrutt'))
  where (select public.my_role()) = 'admin'
$$;

-- One page of orders. p_filter: 'aapne' (open), 'uten_sjafor' (open, no driver) or 'alle'.
-- p_day limits to orders picked up or delivered that day; p_search matches the customer's name,
-- the start of the postal code or the start of the order id. Pass the last row's
-- pickup_starts_at and id to get the next page. At most 100 rows per page.
create function public.admin_orders(
  p_filter text default 'aapne',
  p_day date default null,
  p_search text default null,
  p_after_starts timestamptz default null,
  p_after_id uuid default null,
  p_limit integer default 50,
  p_area_id uuid default null
)
returns table (
  id uuid,
  status public.order_status,
  customer_name text,
  postal_code text,
  pickup_starts_at timestamptz,
  pickup_ends_at timestamptz,
  delivery_starts_at timestamptz,
  delivery_ends_at timestamptz,
  driver_id uuid,
  driver_name text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select nullif(
      -- Capped here too: the client's 80-character limit is not a server rule.
      replace(replace(replace(left(btrim(coalesce(p_search, '')), 80), '\', '\\'), '%', '\%'), '_', '\_'),
      ''
    ) as term
  )
  select
    o.id, o.status, c.display_name, c.postal_code,
    pu.starts_at, pu.ends_at, de.starts_at, de.ends_at,
    o.driver_id, dr.display_name, o.created_at
  from public.orders o
  join public.profiles c     on c.id  = o.customer_id
  join public.time_slots pu  on pu.id = o.pickup_slot_id
  join public.time_slots de  on de.id = o.delivery_slot_id
  left join public.profiles dr on dr.id = o.driver_id
  cross join q
  where (select public.my_role()) = 'admin'
    and case p_filter
      when 'aapne' then o.status not in ('levert', 'avbrutt')
      when 'uten_sjafor' then o.status not in ('levert', 'avbrutt') and o.driver_id is null
      when 'alle' then true
      else false
    end
    and (p_day is null or p_day in (
      (pu.starts_at at time zone 'Europe/Oslo')::date,
      (de.starts_at at time zone 'Europe/Oslo')::date
    ))
    and (p_area_id is null or pu.area_id = p_area_id)
    and (q.term is null
      or c.display_name ilike '%' || q.term || '%'
      or c.postal_code like q.term || '%'
      or o.id::text like lower(q.term) || '%')
    -- A cursor needs both parts; half a cursor would silently skip rows, so it means no cursor.
    and (p_after_starts is null or p_after_id is null or (pu.starts_at, o.id) > (p_after_starts, p_after_id))
  order by pu.starts_at, o.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

-- One order with what admin needs to act on it, including address and phone (sikkerhet.md §1).
-- The status history comes from stop_events(), which already allows admin.
create function public.admin_order(p_order_id uuid)
returns table (
  id uuid,
  status public.order_status,
  customer_name text,
  address_line text,
  postal_code text,
  phone text,
  wash_mode public.wash_mode,
  temperature smallint,
  fragrance_free boolean,
  placement public.placement,
  pickup_starts_at timestamptz,
  pickup_ends_at timestamptz,
  delivery_starts_at timestamptz,
  delivery_ends_at timestamptz,
  driver_id uuid,
  driver_name text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    o.id, o.status, c.display_name, c.address_line, c.postal_code, c.phone,
    o.wash_mode, o.temperature, o.fragrance_free, o.placement,
    pu.starts_at, pu.ends_at, de.starts_at, de.ends_at,
    o.driver_id, dr.display_name, o.created_at
  from public.orders o
  join public.profiles c     on c.id  = o.customer_id
  join public.time_slots pu  on pu.id = o.pickup_slot_id
  join public.time_slots de  on de.id = o.delivery_slot_id
  left join public.profiles dr on dr.id = o.driver_id
  where o.id = p_order_id
    and (select public.my_role()) = 'admin'
$$;

-- Everyone who can drive (drivers, and admins in the pilot) with their load for one day.
create function public.admin_drivers(p_day date default null)
returns table (
  id uuid,
  display_name text,
  role public.user_role,
  open_orders integer,
  today_stops integer,
  done_today integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with d as (select coalesce(p_day, (now() at time zone 'Europe/Oslo')::date) as day)
  select
    p.id,
    p.display_name,
    p.role,
    (select count(*)::integer from public.orders o
       where o.driver_id = p.id and o.status not in ('levert', 'avbrutt')),
    (select count(*)::integer from public.orders o
       join public.time_slots pu on pu.id = o.pickup_slot_id
       join public.time_slots de on de.id = o.delivery_slot_id
       where o.driver_id = p.id and o.status not in ('levert', 'avbrutt')
         and d.day in ((pu.starts_at at time zone 'Europe/Oslo')::date, (de.starts_at at time zone 'Europe/Oslo')::date)),
    (select count(*)::integer from public.order_status_events e
       join public.orders o on o.id = e.order_id
       where o.driver_id = p.id and e.status = 'levert'
         and (e.changed_at at time zone 'Europe/Oslo')::date = d.day)
  from public.profiles p, d
  where p.role in ('sjafor', 'admin')
    and (select public.my_role()) = 'admin'
  order by p.display_name
$$;

revoke execute on function
  public.admin_day_counts(date),
  public.admin_orders(text, date, text, timestamptz, uuid, integer, uuid),
  public.admin_order(uuid),
  public.admin_drivers(date)
from public, anon;
grant execute on function
  public.admin_day_counts(date),
  public.admin_orders(text, date, text, timestamptz, uuid, integer, uuid),
  public.admin_order(uuid),
  public.admin_drivers(date)
to authenticated;

-- Profiles are listed by role (admin_drivers) and orders by driver (overview), so index both.
create index profiles_role_idx on public.profiles (role);
create index orders_driver_id_idx on public.orders (driver_id) where driver_id is not null;

-- Closed orders keep the driver they had: the UI hides the choice, and the database enforces it.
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
  if new.driver_id is distinct from old.driver_id and old.status in ('levert', 'avbrutt') then
    raise exception 'order_closed';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
