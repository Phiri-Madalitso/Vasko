import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Runs every migration against an in-memory Postgres with a minimal Supabase stub,
// then checks the access rules from ADR 0004 as each role. Synthetic data only.
const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

const db = new PGlite();
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const D = '00000000-0000-0000-0000-00000000000d';
const D2 = '00000000-0000-0000-0000-0000000000d2';
const ADM = '00000000-0000-0000-0000-0000000000ad';

// Like Supabase: anon and authenticated get ALL on new objects in public by default,
// so a migration that forgets to revoke shows up here.
await db.exec(`
create role anon; create role authenticated;
create schema auth; grant usage on schema auth to authenticated, anon;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to authenticated, anon;
grant usage on schema public to authenticated, anon;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
create publication supabase_realtime;
`);
for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(join(migrationsDir, file), 'utf8'));
}
await db.exec(`
insert into auth.users values ('${A}'),('${B}'),('${D}'),('${D2}'),('${ADM}');
insert into public.profiles (id, role, display_name, address_line, postal_code, phone) values
 ('${A}','kunde','Kunde A','Testveien 1','0000','+47 00000000'),('${B}','kunde','Kunde B','Testveien 2','0000',null),
 ('${D}','sjafor','Sjåfør 1',null,null,null),('${D2}','sjafor','Sjåfør 2',null,null,null),('${ADM}','admin','Admin',null,null,null);
`);

let pass = 0;
let fail = 0;
const ok = (name, detail = '') => { pass++; console.log('ok  ', name, detail); };
const bad = (name, detail = '') => { fail++; console.log('FAIL', name, detail); };

async function as(uid, sql) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return await db.query(sql); } finally { await db.exec('reset role;'); }
}
async function expectOk(name, fn) {
  try { const r = await fn(); ok(name); return r; } catch (e) { bad(name, e.message); return undefined; }
}
async function expectErr(name, fn, msg) {
  try { await fn(); bad(name, '(no error)'); } catch (e) {
    if (!msg || e.message.includes(msg)) ok(name, `-> ${e.message}`); else bad(name, e.message);
  }
}
async function expectRows(name, fn, count) {
  try {
    const r = await fn();
    if (r.rows.length === count) ok(name); else bad(name, `expected ${count} rows, got ${r.rows.length}`);
  } catch (e) { bad(name, e.message); }
}
const insertOrder = (pickup, delivery) =>
  `insert into public.orders (wash_mode, pickup_slot_id, delivery_slot_id) values ('bruksanvisning','${pickup}','${delivery}') returning id`;

// --- Every table is locked down ------------------------------------------------------
const tables = await db.query(`
  select c.relname, c.relrowsecurity,
         has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon_access
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'`);
for (const t of tables.rows) {
  if (t.relrowsecurity && !t.anon_access) ok(`table ${t.relname} has RLS and no anon access`);
  else bad(`table ${t.relname}`, `rls=${t.relrowsecurity} anon=${t.anon_access}`);
}

// --- Time slots ------------------------------------------------------------------------
const slots = await expectOk('admin creates slots', () => as(ADM, `insert into public.time_slots (kind, starts_at, ends_at) values
  ('henting', now() + interval '1 day', now() + interval '1 day 2 hours'),
  ('levering', now() + interval '3 days', now() + interval '3 days 2 hours'),
  ('henting', now() - interval '1 day', now() - interval '23 hours') returning id`));
const [p, d, past] = slots.rows.map((r) => r.id);
await expectErr('kunde cannot create slots', () => as(A, `insert into public.time_slots (kind, starts_at, ends_at) values ('henting', now()+interval '1 day', now()+interval '2 days')`), 'row-level');

// --- Customer orders -----------------------------------------------------------------
const orderA = (await expectOk('kunde A orders (bruksanvisning)', () => as(A, insertOrder(p, d)))).rows[0].id;
await expectOk('kunde A orders (egendefinert)', () => as(A, `insert into public.orders (wash_mode, temperature, fragrance_free, pickup_slot_id, delivery_slot_id) values ('egendefinert',40,true,'${p}','${d}')`));
const orderB = (await expectOk('kunde B orders', () => as(B, insertOrder(p, d)))).rows[0].id;
await expectErr('egendefinert without temperature fails', () => as(A, `insert into public.orders (wash_mode, pickup_slot_id, delivery_slot_id) values ('egendefinert','${p}','${d}')`), 'check');
await expectErr('kunde cannot set status on insert', () => as(A, `insert into public.orders (wash_mode, pickup_slot_id, delivery_slot_id, status) values ('bruksanvisning','${p}','${d}','levert')`), 'permission');
await expectErr('kunde cannot spoof customer_id', () => as(A, `insert into public.orders (wash_mode, pickup_slot_id, delivery_slot_id, customer_id) values ('bruksanvisning','${p}','${d}','${B}')`), 'permission');
await expectErr('past pickup slot rejected', () => as(A, insertOrder(past, d)), 'invalid_pickup_slot');
await expectErr('swapped slots rejected', () => as(A, insertOrder(d, p)), 'invalid_pickup_slot');
await expectErr('driver cannot create order', () => as(D, insertOrder(p, d)), 'row-level');

await expectRows('A sees only own orders', () => as(A, `select id from public.orders`), 2);
await expectRows('B sees only own profile', () => as(B, `select id from public.profiles`), 1);
await expectErr('kunde cannot update status', () => as(A, `update public.orders set status='levert' where id='${orderA}'`), 'permission');

// --- Admin assigns, drivers move status through set_order_status() ---------------------
const setStatus = (id, status) => `select public.set_order_status('${id}', '${status}')`;
await expectRows('driver sees no orders before assignment', () => as(D, `select id from public.orders`), 0);
await expectRows('driver cannot assign themselves', () => as(D, `update public.orders set driver_id='${D}' where id='${orderA}' returning id`), 0);
await expectErr('driver cannot set status on unassigned order', () => as(D, setStatus(orderA, 'sett')), 'order_not_found');
await expectErr('admin cannot assign a customer as driver', () => as(ADM, `update public.orders set driver_id='${A}' where id='${orderA}'`), 'assignee_not_driver');
await expectOk('admin assigns A order to driver 1', () => as(ADM, `update public.orders set driver_id='${D}' where id='${orderA}'`));
await expectOk('admin assigns B order to driver 2', () => as(ADM, `update public.orders set driver_id='${D2}' where id='${orderB}'`));
await expectErr('admin cannot set status directly', () => as(ADM, `update public.orders set status='levert' where id='${orderA}'`), 'permission');
await expectRows('driver 1 sees only own order', () => as(D, `select id from public.orders`), 1);
await expectOk('driver marks order as seen', () => as(D, setStatus(orderA, 'sett')));
await expectErr('driver cannot skip steps', () => as(D, setStatus(orderA, 'levert')), 'status_must_move_one_step');
await expectErr('driver cannot go back', () => as(D, setStatus(orderA, 'bestilt')), 'status_must_move_one_step');
await expectErr('driver cannot send null status', () => as(D, `select public.set_order_status('${orderA}', null)`), 'invalid_status');
await expectErr('driver cannot cancel', () => as(D, setStatus(orderA, 'avbrutt')), 'status_must_move_one_step');
await expectErr('other driver cannot touch A order', () => as(D2, setStatus(orderA, 'pa_vei_til_henting')), 'order_not_found');
await expectErr('customer cannot set status', () => as(A, setStatus(orderA, 'pa_vei_til_henting')), 'order_not_found');
await expectErr('driver cannot change wash_mode', () => as(D, `update public.orders set wash_mode='egendefinert' where id='${orderA}'`), 'permission');
await expectErr('nobody can set driver_notified from the app', () => as(ADM, `update public.orders set driver_notified=true where id='${orderA}'`), 'permission');
await expectErr('anon cannot call set_order_status', async () => {
  await db.exec('set role anon');
  try { await db.query(setStatus(orderA, 'levert')); } finally { await db.exec('reset role'); }
}, 'permission');

// --- Driver sees the address only for own stops today ----------------------------------
await expectRows('driver sees no address when stop is not today', () => as(D, `select id from public.profiles where role='kunde'`), 0);
await expectOk('admin moves pickup slot to today', () => as(ADM, `update public.time_slots set
  starts_at = (date_trunc('day', now() at time zone 'Europe/Oslo') + interval '12 hours') at time zone 'Europe/Oslo',
  ends_at = (date_trunc('day', now() at time zone 'Europe/Oslo') + interval '14 hours') at time zone 'Europe/Oslo'
  where id = '${p}'`));
await expectRows('driver sees address and phone for own stop today', () => as(D, `select address_line, phone from public.profiles where role='kunde'`), 1);
await expectRows('driver does not see B address (other driver)', () => as(D, `select id from public.profiles where id='${B}'`), 0);
await expectOk('driver moves one step', () => as(D, setStatus(orderA, 'pa_vei_til_henting')));

// --- Admin ---------------------------------------------------------------------------
await expectOk('admin can correct status backwards', () => as(ADM, setStatus(orderA, 'sett')));
await expectOk('admin can cancel', () => as(ADM, setStatus(orderB, 'avbrutt')));
await expectRows('driver 2 loses address access when order is cancelled', () => as(D2, `select id from public.profiles where id='${B}'`), 0);

// --- Status history ------------------------------------------------------------------
const events = await as(A, `select status, changed_by from public.order_status_events where order_id='${orderA}' order by id`);
const history = events.rows.map((r) => r.status).join(' -> ');
if (history === 'bestilt -> sett -> pa_vei_til_henting -> sett') ok('A sees own status history', history); else bad('A status history', history);
if (events.rows[1]?.changed_by === D) ok('history records who changed status'); else bad('history changed_by', String(events.rows[1]?.changed_by));
await expectRows('B sees no events for A order', () => as(B, `select * from public.order_status_events where order_id='${orderA}'`), 0);

// --- Push subscriptions --------------------------------------------------------------
await expectOk('A saves push subscription', () => as(A, `insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://fcm.googleapis.com/fcm/send/abc','x','y')`));
await expectErr('push endpoint must be a known push service', () => as(A, `insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://evil.example/x','x','y')`), 'check');
await expectRows('B cannot see A push subscription', () => as(B, `select * from public.push_subscriptions`), 0);

// --- Anonymous -----------------------------------------------------------------------
await expectErr('anon sees nothing', async () => {
  await db.exec('set role anon');
  try { await db.query('select * from public.orders'); } finally { await db.exec('reset role'); }
}, 'permission');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
