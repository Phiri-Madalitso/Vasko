import { supabase } from '../lib/supabase';
import { parseAdminDriver, parseAdminOrder, parseAdminOrderRow, parseDayCounts } from '../domain/admin';
import type { AdminDriver, AdminOrder, AdminOrderRow, Cursor, DayCounts, OrderFilter } from '../domain/admin';

// Admin calls. The database checks the role in every function and RLS policy; these only shape
// the request and validate what comes back.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireUuid(id: string, what: string): void {
  if (!UUID.test(id)) throw new Error(`Invalid ${what}`);
}

function list(data: unknown): unknown[] {
  if (!Array.isArray(data)) throw new Error('Expected a list');
  return data;
}

export const PAGE_SIZE = 50;

export async function getDayCounts(): Promise<DayCounts> {
  const { data, error } = await supabase.rpc('admin_day_counts');
  if (error) throw error;
  const [row] = list(data);
  return parseDayCounts(row);
}

export async function listDrivers(): Promise<AdminDriver[]> {
  const { data, error } = await supabase.rpc('admin_drivers');
  if (error) throw error;
  return list(data).map(parseAdminDriver);
}

export type OrderQuery = { filter: OrderFilter; search?: string; cursor?: Cursor | null };

/** One page of orders, sorted by pickup. Pass the previous page's cursor to continue. */
export async function listAdminOrders({ filter, search, cursor }: OrderQuery): Promise<AdminOrderRow[]> {
  if (cursor) requireUuid(cursor.afterId, 'cursor');
  const term = search?.trim().slice(0, 80);
  const { data, error } = await supabase.rpc('admin_orders', {
    p_filter: filter,
    p_search: term ? term : null,
    p_after_starts: cursor ? cursor.afterStarts.toISOString() : null,
    p_after_id: cursor ? cursor.afterId : null,
    p_limit: PAGE_SIZE,
  });
  if (error) throw error;
  return list(data).map(parseAdminOrderRow);
}

export async function getAdminOrder(id: string): Promise<AdminOrder | null> {
  requireUuid(id, 'order id');
  const { data, error } = await supabase.rpc('admin_order', { p_order_id: id });
  if (error) throw error;
  const [row] = list(data);
  return row === undefined ? null : parseAdminOrder(row);
}

/** Assign or remove the driver. The database only accepts drivers and admins as assignees. */
export async function assignDriver(orderId: string, driverId: string | null): Promise<void> {
  requireUuid(orderId, 'order id');
  if (driverId !== null) requireUuid(driverId, 'driver id');
  // RLS turns a forbidden update into zero rows without an error, so check that one row changed.
  const { data, error } = await supabase.from('orders').update({ driver_id: driverId }).eq('id', orderId).select('id');
  if (error) throw error;
  if (!Array.isArray(data) || data.length !== 1) throw new Error('Driver was not assigned');
}
