// Driver-side model. Mirrors sjafor/index.html from MS-V1-SjaforSide and
// supabase/migrations/20261129200000_driver_stops.sql. Change together.

import { ORDER_STATUSES } from './order';
import type { OrderStatus } from './order';

export type DriverTask = 'Henting' | 'Til renseriet' | 'Levering' | 'Ferdig';

export type DriverStop = {
  id: string;
  status: OrderStatus;
  customerName: string;
  addressLine: string;
  postalCode: string;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  pickupStartsAt: Date;
  pickupEndsAt: Date;
  deliveryStartsAt: Date;
  deliveryEndsAt: Date;
};

export type StopEvent = {
  status: OrderStatus;
  changedAt: Date;
};

/** Button text for each actionable status (from ACTION in the prototype). */
export const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  bestilt: 'Marker som sett',
  sett: 'Jeg er på vei',
  pa_vei_til_henting: 'Marker som hentet',
  hentet: 'Levert til renseriet',
  levert_renseri: 'Hentet fra renseriet',
  hentet_fra_renseri: 'På vei til kunde',
  pa_vei_til_kunde: 'Marker som levert',
};

export function taskOf(status: OrderStatus): DriverTask {
  if (status === 'levert') return 'Ferdig';
  const idx = ORDER_STATUSES.indexOf(status);
  if (idx <= ORDER_STATUSES.indexOf('pa_vei_til_henting')) return 'Henting';
  if (idx <= ORDER_STATUSES.indexOf('levert_renseri')) return 'Til renseriet';
  return 'Levering';
}

/** Next status the driver can advance to, or null if the order is done. */
export function nextStatus(status: OrderStatus): OrderStatus | null {
  if (status === 'levert' || status === 'avbrutt') return null;
  const idx = ORDER_STATUSES.indexOf(status);
  const next = ORDER_STATUSES[idx + 1];
  return !next || next === 'avbrutt' ? null : next;
}

function relevantSlot(stop: DriverStop): Date {
  const task = taskOf(stop.status);
  return task === 'Levering' || task === 'Ferdig' ? stop.deliveryStartsAt : stop.pickupStartsAt;
}

export function isToday(stop: DriverStop): boolean {
  return relevantSlot(stop).toDateString() === new Date().toDateString();
}

/** True if the stop belongs to a future date (not today, not in-progress). */
export function isLater(stop: DriverStop): boolean {
  const start = relevantSlot(stop);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return start >= tomorrow;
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

function numOrNull(row: Row, key: string): number | null {
  const v = row[key];
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number') throw new Error(`Expected number or null in ${key}`);
  return v;
}

function date(row: Row, key: string): Date {
  const d = new Date(str(row, key));
  if (Number.isNaN(d.getTime())) throw new Error(`Expected date in ${key}`);
  return d;
}

function isOrderStatus(v: unknown): v is OrderStatus {
  return typeof v === 'string' && (ORDER_STATUSES as readonly string[]).includes(v);
}

export function parseDriverStop(value: unknown): DriverStop {
  if (!isRow(value)) throw new Error('Expected driver stop row');
  const status = value['status'];
  if (!isOrderStatus(status)) throw new Error('Invalid status');
  return {
    id: str(value, 'id'),
    status,
    customerName: str(value, 'customer_name'),
    addressLine: str(value, 'address_line'),
    postalCode: str(value, 'postal_code'),
    phone: strOrNull(value, 'phone'),
    lat: numOrNull(value, 'lat'),
    lng: numOrNull(value, 'lng'),
    pickupStartsAt: date(value, 'pickup_starts_at'),
    pickupEndsAt: date(value, 'pickup_ends_at'),
    deliveryStartsAt: date(value, 'delivery_starts_at'),
    deliveryEndsAt: date(value, 'delivery_ends_at'),
  };
}

export function parseStopEvent(value: unknown): StopEvent {
  if (!isRow(value)) throw new Error('Expected stop event row');
  const status = value['status'];
  if (!isOrderStatus(status)) throw new Error('Invalid status');
  return {
    status,
    changedAt: date(value, 'changed_at'),
  };
}
