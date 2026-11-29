-- Pilot schema (ADR 0004). All access control lives here: the PWA is never trusted.
-- Roles: kunde (customer), sjafor (driver), admin. Users are created by us in the dashboard.

create type public.user_role as enum ('kunde', 'sjafor', 'admin');

-- Order matters: drivers may only move an order one step forward along this list (set_order_status).
create type public.order_status as enum (
  'bestilt',             -- customer placed the order
  'sett',                -- driver has seen it
  'pa_vei_til_henting',  -- driver on the way to pick up
  'hentet',              -- picked up from the door
  'levert_renseri',      -- handed in at the dry cleaner
  'hentet_fra_renseri',  -- collected from the dry cleaner
  'pa_vei_til_kunde',    -- on the way back (customer gets push)
  'levert',              -- delivered (customer gets push)
  'avbrutt'              -- cancelled, admin only
  -- Keep 'levert' and 'avbrutt' last: set_order_status treats them as final for drivers.
);

create type public.wash_mode as enum ('bruksanvisning', 'egendefinert');
create type public.slot_kind as enum ('henting', 'levering');
-- Only the door in the pilot. Add 'bod' and 'garasje' later with ALTER TYPE ... ADD VALUE.
create type public.placement as enum ('dor');

-- Profiles ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'kunde',
  display_name text not null check (char_length(display_name) between 1 and 80),
  address_line text check (char_length(address_line) <= 200),
  postal_code text check (postal_code ~ '^[0-9]{4}$'),
  phone text check (phone ~ '^\+?[0-9 ]{8,16}$'),
  created_at timestamptz not null default now()
);

-- SECURITY DEFINER so policies can read the caller's role without recursing into profiles' RLS.
create function public.my_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- Time slots (set up by admin, chosen by customers) ---------------------------

create table public.time_slots (
  id uuid primary key default gen_random_uuid(),
  kind public.slot_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index time_slots_kind_starts_at_idx on public.time_slots (kind, starts_at);

-- Orders ----------------------------------------------------------------------

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  wash_mode public.wash_mode not null,
  temperature smallint check (temperature in (30, 40, 60)),
  fragrance_free boolean,
  pickup_slot_id uuid not null references public.time_slots (id),
  delivery_slot_id uuid not null references public.time_slots (id),
  placement public.placement not null default 'dor',
  status public.order_status not null default 'bestilt',
  driver_id uuid references public.profiles (id) on delete set null,
  -- Set by the 45-minute reminder job (service role only), so the driver is reminded once.
  driver_notified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Custom preferences only make sense in "egendefinert" mode.
  check (
    (wash_mode = 'bruksanvisning' and temperature is null and fragrance_free is null)
    or (wash_mode = 'egendefinert' and temperature is not null and fragrance_free is not null)
  )
);

create index orders_customer_id_idx on public.orders (customer_id, created_at desc);
create index orders_status_idx on public.orders (status);

create table public.order_status_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

create index order_status_events_order_id_idx on public.order_status_events (order_id, changed_at);

-- Push subscriptions (Web Push) -------------------------------------------------

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Only real push services, so the send-push function can never be pointed at other hosts.
  endpoint text not null unique check (
    endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Triggers ------------------------------------------------------------------------

create function public.validate_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pickup public.time_slots;
  delivery public.time_slots;
begin
  -- Never trust what the client sends for these.
  new.customer_id := auth.uid();
  new.status := 'bestilt';
  new.driver_id := null;

  select * into pickup from public.time_slots where id = new.pickup_slot_id;
  select * into delivery from public.time_slots where id = new.delivery_slot_id;

  if pickup.id is null or pickup.kind <> 'henting' or not pickup.is_active or pickup.starts_at <= now() then
    raise exception 'invalid_pickup_slot';
  end if;
  if delivery.id is null or delivery.kind <> 'levering' or not delivery.is_active then
    raise exception 'invalid_delivery_slot';
  end if;
  if delivery.starts_at < pickup.ends_at then
    raise exception 'delivery_before_pickup';
  end if;

  return new;
end;
$$;

create trigger orders_validate_insert
before insert on public.orders
for each row execute function public.validate_new_order();

create function public.validate_order_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only admin can update orders directly (RLS), and only real drivers can be assigned.
  if new.driver_id is not null and new.driver_id is distinct from old.driver_id
    and not exists (select 1 from public.profiles where id = new.driver_id and role = 'sjafor') then
    raise exception 'assignee_not_driver';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger orders_validate_update
before update on public.orders
for each row execute function public.validate_order_update();

-- The only way to change status. Drivers: their own order, exactly one step forward,
-- never 'avbrutt'. Admin: any status, to correct mistakes or cancel.
create function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.orders;
  statuses public.order_status[] := enum_range(null::public.order_status);
  caller_role public.user_role := public.my_role();
begin
  if p_status is null then
    raise exception 'invalid_status';
  end if;

  -- Access is checked in the query, so callers never lock rows they may not touch.
  -- Same message for "missing" and "not yours", so ids of other orders cannot be probed.
  select * into current_order
  from public.orders
  where id = p_order_id
    and (caller_role = 'admin' or (caller_role = 'sjafor' and driver_id = auth.uid()))
  for update;
  if current_order.id is null then
    raise exception 'order_not_found';
  end if;

  if caller_role = 'sjafor' and (
    current_order.status in ('levert', 'avbrutt')
    or p_status = 'avbrutt'
    or array_position(statuses, p_status) <> array_position(statuses, current_order.status) + 1
  ) then
    raise exception 'status_must_move_one_step';
  end if;

  update public.orders set status = p_status where id = p_order_id;
end;
$$;

create function public.log_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_events (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger orders_log_status
after insert or update of status on public.orders
for each row execute function public.log_order_status();

-- Privileges: start from nothing, then grant exactly what the PWA needs. ------------

revoke all on public.profiles, public.time_slots, public.orders,
  public.order_status_events, public.push_subscriptions from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.validate_new_order(), public.validate_order_update(),
  public.log_order_status() from public, anon, authenticated;
revoke execute on function public.set_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.time_slots to authenticated;
grant select on public.orders to authenticated;
grant insert (wash_mode, temperature, fragrance_free, pickup_slot_id, delivery_slot_id, placement)
  on public.orders to authenticated;
-- Status only changes through set_order_status(); admin assigns drivers directly.
grant update (driver_id) on public.orders to authenticated;
grant select on public.order_status_events to authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

-- Row Level Security --------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.time_slots enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_events enable row level security;
alter table public.push_subscriptions enable row level security;

-- Profiles: yourself, admin, and drivers only for their own stops today.
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_select_admin on public.profiles
  for select to authenticated using (public.my_role() = 'admin');
-- Drivers see a customer's address only for their own open order with a slot today (docs/sikkerhet.md §1).
create policy profiles_select_driver on public.profiles
  for select to authenticated using (
    public.my_role() = 'sjafor'
    and exists (
      select 1
      from public.orders o
      join public.time_slots t on t.id in (o.pickup_slot_id, o.delivery_slot_id)
      where o.customer_id = profiles.id
        and o.driver_id = auth.uid()
        and o.status not in ('levert', 'avbrutt')
        and (t.starts_at at time zone 'Europe/Oslo')::date = (now() at time zone 'Europe/Oslo')::date
    )
  );

-- Time slots: everyone logged in can read, only admin can change.
create policy time_slots_select on public.time_slots
  for select to authenticated using (true);
create policy time_slots_admin_insert on public.time_slots
  for insert to authenticated with check (public.my_role() = 'admin');
create policy time_slots_admin_update on public.time_slots
  for update to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy time_slots_admin_delete on public.time_slots
  for delete to authenticated using (public.my_role() = 'admin');

-- Orders: customers create and read their own. Drivers see orders admin assigned to them; admin sees all.
create policy orders_customer_select on public.orders
  for select to authenticated using (customer_id = auth.uid());
create policy orders_customer_insert on public.orders
  for insert to authenticated with check (public.my_role() = 'kunde' and customer_id = auth.uid());
create policy orders_driver_select on public.orders
  for select to authenticated using (public.my_role() = 'sjafor' and driver_id = auth.uid());
create policy orders_admin_select on public.orders
  for select to authenticated using (public.my_role() = 'admin');
create policy orders_admin_update on public.orders
  for update to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- Same visibility as the order itself (the subquery runs with the caller's RLS on orders).
create policy order_status_events_select on public.order_status_events
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_status_events.order_id)
  );

create policy push_subscriptions_own on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Realtime: lets the customer's "Følg bestillingen" screen update live (RLS still applies).
alter publication supabase_realtime add table public.orders;
