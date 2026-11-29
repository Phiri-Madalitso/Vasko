-- Scalability groundwork (docs/pilot-oppgaver.md, "Algoritmer"):
--   1. Areas: postal code -> area, and every time slot belongs to an area (fixed routes per district).
--   2. Slot capacity with atomic booking, so two customers can never take the last spot.
--   3. Minimum processing time between pickup and delivery (what the dry cleaner can handle).
--   4. Notification outbox: one row per message, idempotent, retried with exponential backoff.
--   5. 45-minute driver reminder as a scheduled job (pg_cron).
--   6. Indexes for the small "open orders" working set, and time-in-status for admin.

-- 1. Areas -------------------------------------------------------------------------------

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.area_postal_codes (
  postal_code text primary key check (postal_code ~ '^[0-9]{4}$'),
  area_id uuid not null references public.areas (id) on delete cascade
);

create index area_postal_codes_area_id_idx on public.area_postal_codes (area_id);

-- The pilot starts with one area holding the postal codes of the customers we already have.
insert into public.areas (name) values ('Pilotområde');
insert into public.area_postal_codes (postal_code, area_id)
select distinct p.postal_code, a.id
from public.profiles p
cross join public.areas a
where p.role = 'kunde' and p.postal_code is not null and a.name = 'Pilotområde';

create function public.my_area()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select apc.area_id
  from public.profiles p
  join public.area_postal_codes apc on apc.postal_code = p.postal_code
  where p.id = auth.uid()
$$;

-- 2. Settings ----------------------------------------------------------------------------

-- Exactly one row.
create table public.app_settings (
  id boolean primary key default true check (id),
  -- Hours from the end of pickup to the start of delivery. 44 fits the current rhythm
  -- (Tue pickup -> Thu delivery, Thu -> Sat). Raise it if the dry cleaner needs longer.
  min_processing_hours smallint not null default 44 check (min_processing_hours between 0 and 336),
  updated_at timestamptz not null default now()
);

insert into public.app_settings default values;

-- 3. Slot capacity -------------------------------------------------------------------------

alter table public.time_slots
  add column area_id uuid references public.areas (id) on delete restrict,
  add column capacity smallint not null default 3 check (capacity > 0),
  add column booked smallint not null default 0;

update public.time_slots set area_id = (select id from public.areas where name = 'Pilotområde');

update public.time_slots t
set booked = (
  select count(*)
  from public.orders o
  where o.status <> 'avbrutt' and t.id in (o.pickup_slot_id, o.delivery_slot_id)
);

alter table public.time_slots
  alter column area_id set not null,
  add constraint time_slots_booked_within_capacity check (booked between 0 and capacity);

drop index public.time_slots_kind_starts_at_idx;
create index time_slots_available_idx on public.time_slots (area_id, kind, starts_at) where is_active;

-- What the customer can choose: own area, active, in the future, not full, and for delivery
-- far enough after the chosen pickup. Customers never see other areas' slots or the settings
-- (the table policies below only show slots on the caller's own orders).
create function public.available_slots(p_kind public.slot_kind, p_pickup_slot_id uuid default null)
returns table (id uuid, kind public.slot_kind, starts_at timestamptz, ends_at timestamptz, spots_left integer)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.kind, t.starts_at, t.ends_at, (t.capacity - t.booked)::integer
  from public.time_slots t
  where t.kind = p_kind
    and t.is_active
    and t.starts_at > now()
    and t.booked < t.capacity
    and t.area_id = public.my_area()
    and (
      p_pickup_slot_id is null
      or t.starts_at >= (
        select p.ends_at + make_interval(hours => s.min_processing_hours)
        from public.time_slots p, public.app_settings s
        where p.id = p_pickup_slot_id
      )
    )
  order by t.starts_at
$$;

-- Replaces the version from the init migration: same checks, plus area, processing time
-- and an atomic reservation of one spot in each slot.
create or replace function public.validate_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pickup public.time_slots;
  delivery public.time_slots;
  customer_area uuid := public.my_area();
  min_hours smallint := coalesce((select min_processing_hours from public.app_settings), 44);
begin
  new.customer_id := auth.uid();
  new.status := 'bestilt';
  new.driver_id := null;
  new.driver_notified := false;

  select * into pickup from public.time_slots where id = new.pickup_slot_id;
  select * into delivery from public.time_slots where id = new.delivery_slot_id;

  if pickup.id is null or pickup.kind <> 'henting' or not pickup.is_active or pickup.starts_at <= now() then
    raise exception 'invalid_pickup_slot';
  end if;
  if delivery.id is null or delivery.kind <> 'levering' or not delivery.is_active then
    raise exception 'invalid_delivery_slot';
  end if;
  if customer_area is null or pickup.area_id <> customer_area or delivery.area_id <> customer_area then
    raise exception 'outside_area';
  end if;
  if delivery.starts_at < pickup.ends_at then
    raise exception 'delivery_before_pickup';
  end if;
  if delivery.starts_at < pickup.ends_at + make_interval(hours => min_hours) then
    raise exception 'delivery_too_soon';
  end if;

  -- Atomic: the row lock makes a concurrent booking wait and re-check booked < capacity.
  update public.time_slots set booked = booked + 1 where id = pickup.id and booked < capacity;
  if not found then
    raise exception 'slot_full';
  end if;
  update public.time_slots set booked = booked + 1 where id = delivery.id and booked < capacity;
  if not found then
    raise exception 'slot_full';
  end if;

  return new;
end;
$$;

-- A cancelled order gives its spots back. Un-cancelling takes them again, if still free.
create function public.adjust_slot_bookings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  reserved integer;
begin
  if new.status = 'avbrutt' and old.status <> 'avbrutt' then
    update public.time_slots set booked = booked - 1
    where id in (new.pickup_slot_id, new.delivery_slot_id);
  elsif old.status = 'avbrutt' and new.status <> 'avbrutt' then
    update public.time_slots set booked = booked + 1
    where id in (new.pickup_slot_id, new.delivery_slot_id) and booked < capacity;
    get diagnostics reserved = row_count;
    -- Both slots must still have room, otherwise the whole status change is rolled back.
    if reserved <> 2 then
      raise exception 'slot_full';
    end if;
  end if;
  return new;
end;
$$;

create trigger orders_adjust_slot_bookings
after update of status on public.orders
for each row execute function public.adjust_slot_bookings();

-- Deleting an order (e.g. when a customer account is erased under GDPR) frees its spots too.
create function public.release_slot_bookings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status <> 'avbrutt' then
    update public.time_slots set booked = booked - 1
    where id in (old.pickup_slot_id, old.delivery_slot_id) and booked > 0;
  end if;
  return old;
end;
$$;

create trigger orders_release_slot_bookings
after delete on public.orders
for each row execute function public.release_slot_bookings();

-- One household cannot fill a slot alone (double tap, "Prøv igjen" or on purpose).
create unique index orders_one_open_per_pickup_slot
  on public.orders (customer_id, pickup_slot_id) where status <> 'avbrutt';

-- Customers choose through available_slots(); the table itself only shows slots on your own
-- orders, so nobody can count how many households put laundry out in each slot.
drop policy time_slots_select on public.time_slots;
create policy time_slots_select_admin on public.time_slots
  for select to authenticated using (public.my_role() = 'admin');
create policy time_slots_select_own_orders on public.time_slots
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where time_slots.id in (o.pickup_slot_id, o.delivery_slot_id)
    )
  );

-- 4. Notification outbox -------------------------------------------------------------------

create type public.notification_kind as enum ('kunde_pa_vei', 'kunde_levert', 'sjafor_paminnelse');
create type public.notification_state as enum ('venter', 'sendt', 'feilet');

-- Only the push sender (service role) reads this table. It never holds message text,
-- names or addresses: the sender maps kind -> generic text (skill kundemeldinger).
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  state public.notification_state not null default 'venter',
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  -- Idempotency: at most one message of each kind per order, even if a status is set twice.
  unique (order_id, kind)
);

create index notifications_due_idx on public.notifications (next_attempt_at) where state = 'venter';
create index notifications_recipient_id_idx on public.notifications (recipient_id);

create function public.enqueue_customer_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pa_vei_til_kunde' then
    insert into public.notifications (order_id, recipient_id, kind)
    values (new.id, new.customer_id, 'kunde_pa_vei')
    on conflict (order_id, kind) do nothing;
  elsif new.status = 'levert' then
    insert into public.notifications (order_id, recipient_id, kind)
    values (new.id, new.customer_id, 'kunde_levert')
    on conflict (order_id, kind) do nothing;
  end if;
  return new;
end;
$$;

create trigger orders_enqueue_customer_notification
after update of status on public.orders
for each row when (new.status is distinct from old.status)
execute function public.enqueue_customer_notification();

-- Hands out due messages to one sender at a time. SKIP LOCKED lets several senders run
-- without taking the same row; the 5-minute lease retries rows from a sender that crashed.
create function public.claim_notifications(p_limit integer default 50)
returns table (id uuid, order_id uuid, recipient_id uuid, kind public.notification_kind)
language sql
security definer
set search_path = ''
as $$
  update public.notifications n
  set attempts = n.attempts + 1, next_attempt_at = now() + interval '5 minutes'
  where n.id in (
    select d.id from public.notifications d
    where d.state = 'venter' and d.next_attempt_at <= now()
    order by d.next_attempt_at
    limit least(greatest(p_limit, 1), 500)
    for update skip locked
  )
  returning n.id, n.order_id, n.recipient_id, n.kind
$$;

-- Exponential backoff: 2, 4, 8, 16 minutes, then give up after 5 attempts.
create function public.complete_notification(p_id uuid, p_ok boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
  set state = case
        when p_ok then 'sendt'::public.notification_state
        when attempts >= 5 then 'feilet'::public.notification_state
        else 'venter'::public.notification_state
      end,
      sent_at = case when p_ok then now() end,
      next_attempt_at = now() + make_interval(mins => power(2, attempts)::integer)
  where id = p_id and state = 'venter'
$$;

-- 5. Driver reminder 45 minutes before pickup -------------------------------------------------

create index orders_reminder_due_idx on public.orders (pickup_slot_id)
  where driver_id is not null and not driver_notified;

-- Safe to run any number of times: driver_notified and the outbox's unique key stop duplicates.
create function public.enqueue_driver_reminders()
returns integer
language sql
security definer
set search_path = ''
as $$
  with due as (
    update public.orders o
    set driver_notified = true
    from public.time_slots t
    where t.id = o.pickup_slot_id
      and o.driver_id is not null
      and not o.driver_notified
      and o.status in ('bestilt', 'sett')
      and t.starts_at > now()
      and t.starts_at <= now() + interval '45 minutes'
    returning o.id, o.driver_id
  ), queued as (
    insert into public.notifications (order_id, recipient_id, kind)
    select id, driver_id, 'sjafor_paminnelse' from due
    on conflict (order_id, kind) do nothing
    returning 1
  )
  select count(*)::integer from queued
$$;

-- Supabase has pg_cron; the local test database does not, so only schedule where it exists.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('vasko-sjafor-paminnelser', '* * * * *', 'select public.enqueue_driver_reminders()');
  end if;
end;
$$;

-- 6. Indexes and admin insight ----------------------------------------------------------------

-- Delivered and cancelled orders pile up forever; the open set the app works on stays small.
drop index public.orders_status_idx;
create index orders_open_idx on public.orders (driver_id, status) where status not in ('levert', 'avbrutt');
create index orders_pickup_slot_id_idx on public.orders (pickup_slot_id);
create index orders_delivery_slot_id_idx on public.orders (delivery_slot_id);

-- How long each order spent in each status, from the append-only event log.
-- security_invoker: callers only see rows their own RLS allows.
create view public.order_status_durations
with (security_invoker = true)
as
select
  e.order_id,
  e.status,
  e.changed_at as entered_at,
  lead(e.changed_at) over (partition by e.order_id order by e.changed_at, e.id) as left_at,
  coalesce(lead(e.changed_at) over (partition by e.order_id order by e.changed_at, e.id), now()) - e.changed_at
    as duration
from public.order_status_events e;

-- Privileges and RLS -----------------------------------------------------------------------

revoke all on public.areas, public.area_postal_codes, public.app_settings, public.notifications,
  public.order_status_durations from anon, authenticated;
revoke execute on function public.my_area(), public.available_slots(public.slot_kind, uuid),
  public.adjust_slot_bookings(), public.release_slot_bookings(), public.enqueue_customer_notification(),
  public.claim_notifications(integer), public.complete_notification(uuid, boolean),
  public.enqueue_driver_reminders() from public, anon, authenticated;

grant execute on function public.available_slots(public.slot_kind, uuid) to authenticated;
grant execute on function public.claim_notifications(integer), public.complete_notification(uuid, boolean),
  public.enqueue_driver_reminders() to service_role;

-- Admin manages areas and settings; booked is only ever changed by the triggers above.
grant select, insert, update, delete on public.areas, public.area_postal_codes to authenticated;
grant select, update (min_processing_hours) on public.app_settings to authenticated;
revoke insert, update on public.time_slots from authenticated;
grant insert (kind, starts_at, ends_at, is_active, capacity, area_id) on public.time_slots to authenticated;
grant update (starts_at, ends_at, is_active, capacity, area_id) on public.time_slots to authenticated;
grant select on public.order_status_durations to authenticated;

alter table public.areas enable row level security;
alter table public.area_postal_codes enable row level security;
alter table public.app_settings enable row level security;
alter table public.notifications enable row level security;

create policy areas_admin on public.areas
  for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy area_postal_codes_admin on public.area_postal_codes
  for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy app_settings_admin_select on public.app_settings
  for select to authenticated using (public.my_role() = 'admin');
create policy app_settings_admin_update on public.app_settings
  for update to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
-- notifications: RLS on and no policies, so only the service role can touch it.
