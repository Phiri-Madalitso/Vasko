// Admin-side model. Mirrors supabase/migrations/20261205150000_admin_overview.sql. Change together.
// The list rows carry name and postal code only; address and phone come with one order at a time.

import { ORDER_STATUSES } from './order';
import type { OrderStatus, Temperature, WashPreferences } from './order';

export type OrderFilter = 'aapne' | 'uten_sjafor' | 'alle';

export const FILTER_LABEL: Record<OrderFilter, string> = {
  aapne: 'Åpne ordre',
  uten_sjafor: 'Uten sjåfør',
  alle: 'Alle',
};

/** Internal status names for admin, who sees every step (customers see a simplified version). */
export const ADMIN_STATUS_LABEL: Record<OrderStatus, string> = {
  bestilt: 'Bestilt',
  sett: 'Mottatt av sjåfør',
  pa_vei_til_henting: 'På vei til henting',
  hentet: 'Hentet',
  levert_renseri: 'Levert til renseriet',
  hentet_fra_renseri: 'Hentet fra renseriet',
  pa_vei_til_kunde: 'På vei til kunden',
  levert: 'Levert',
  avbrutt: 'Avbrutt',
};

export type DayCounts = { pickups: number; deliveries: number; unassigned: number; openOrders: number };

export type AdminOrderRow = {
  id: string;
  status: OrderStatus;
  customerName: string;
  postalCode: string | null;
  pickupStartsAt: Date;
  pickupEndsAt: Date;
  deliveryStartsAt: Date;
  deliveryEndsAt: Date;
  driverId: string | null;
  driverName: string | null;
  createdAt: Date;
};

export type AdminOrder = AdminOrderRow & {
  addressLine: string | null;
  phone: string | null;
  preferences: WashPreferences;
};

export type AdminDriver = {
  id: string;
  name: string;
  role: 'sjafor' | 'admin';
  openOrders: number;
  todayStops: number;
  doneToday: number;
};

export type Cursor = { afterStarts: Date; afterId: string };

/** Where the next page starts, or null when this page was the last. */
export function nextCursor(rows: AdminOrderRow[], limit: number): Cursor | null {
  const last = rows.at(-1);
  return rows.length < limit || last === undefined ? null : { afterStarts: last.pickupStartsAt, afterId: last.id };
}

// --- Parsers (validate rows at the Supabase boundary) ---

type Row = Record<string, unknown>;

function isRow(v: unknown): v is Row {
  return typeof v === 'object' && v !== null;
}

function str(row: Row, key: string): string {
  const v = row[key];
  if (typeof v !== 'string') throw new Error(`Expected string in ${key}`);
  return v;
}

function strOrNull(row: Row, key: string): string | null {
  const v = row[key];
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') throw new Error(`Expected string or null in ${key}`);
  return v;
}

function int(row: Row, key: string): number {
  const v = row[key];
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new Error(`Expected count in ${key}`);
  return v;
}

function date(row: Row, key: string): Date {
  const d = new Date(str(row, key));
  if (Number.isNaN(d.getTime())) throw new Error(`Expected date in ${key}`);
  return d;
}

function status(row: Row): OrderStatus {
  const v = row['status'];
  if (typeof v !== 'string' || !(ORDER_STATUSES as readonly string[]).includes(v)) throw new Error('Invalid status');
  return v as OrderStatus;
}

function isTemperature(v: unknown): v is Temperature {
  return v === 30 || v === 40 || v === 60;
}

function preferences(row: Row): WashPreferences {
  const mode = row['wash_mode'];
  if (mode === 'bruksanvisning') return { washMode: 'bruksanvisning' };
  const temperature = row['temperature'];
  const fragranceFree = row['fragrance_free'];
  if (mode === 'egendefinert' && isTemperature(temperature) && typeof fragranceFree === 'boolean') {
    return { washMode: 'egendefinert', temperature, fragranceFree };
  }
  throw new Error('Invalid wash preferences');
}

export function parseDayCounts(value: unknown): DayCounts {
  if (!isRow(value)) throw new Error('Expected day counts');
  return {
    pickups: int(value, 'pickups'),
    deliveries: int(value, 'deliveries'),
    unassigned: int(value, 'unassigned'),
    openOrders: int(value, 'open_orders'),
  };
}

export function parseAdminOrderRow(value: unknown): AdminOrderRow {
  if (!isRow(value)) throw new Error('Expected order row');
  return {
    id: str(value, 'id'),
    status: status(value),
    customerName: str(value, 'customer_name'),
    postalCode: strOrNull(value, 'postal_code'),
    pickupStartsAt: date(value, 'pickup_starts_at'),
    pickupEndsAt: date(value, 'pickup_ends_at'),
    deliveryStartsAt: date(value, 'delivery_starts_at'),
    deliveryEndsAt: date(value, 'delivery_ends_at'),
    driverId: strOrNull(value, 'driver_id'),
    driverName: strOrNull(value, 'driver_name'),
    createdAt: date(value, 'created_at'),
  };
}

export function parseAdminOrder(value: unknown): AdminOrder {
  if (!isRow(value)) throw new Error('Expected order');
  if (value['placement'] !== 'dor') throw new Error('Invalid placement');
  return {
    ...parseAdminOrderRow(value),
    addressLine: strOrNull(value, 'address_line'),
    phone: strOrNull(value, 'phone'),
    preferences: preferences(value),
  };
}

export function parseAdminDriver(value: unknown): AdminDriver {
  if (!isRow(value)) throw new Error('Expected driver');
  const role = value['role'];
  if (role !== 'sjafor' && role !== 'admin') throw new Error('Invalid driver role');
  return {
    id: str(value, 'id'),
    name: str(value, 'display_name'),
    role,
    openOrders: int(value, 'open_orders'),
    todayStops: int(value, 'today_stops'),
    doneToday: int(value, 'done_today'),
  };
}
