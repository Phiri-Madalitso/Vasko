// Driver-side model. Mirrors supabase/migrations/20261204233000_driver_stops_today_only.sql:
// name, address, phone and coordinates are null for stops that are not today. Change together.

import { ORDER_STATUSES } from './order';
import type { OrderStatus } from './order';

export type DriverTask = 'Henting' | 'Til renseriet' | 'Levering' | 'Ferdig';

export type DriverStop = {
  id: string;
  status: OrderStatus;
  customerName: string | null;
  addressLine: string | null;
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
  hentet: 'Marker som levert til renseriet',
  levert_renseri: 'Marker som hentet fra renseriet',
  hentet_fra_renseri: 'Jeg er på vei til kunden',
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

/** The checklist on the stop screen: every status after "bestilt", in order. */
export const STEP_LABEL: Partial<Record<OrderStatus, string>> = {
  sett: 'Bestillingen er sett',
  pa_vei_til_henting: 'På vei til henting',
  hentet: 'Hentet',
  levert_renseri: 'Levert til renseriet',
  hentet_fra_renseri: 'Hentet fra renseriet',
  pa_vei_til_kunde: 'På vei til kunden',
  levert: 'Levert',
};

export type ChecklistStep = { status: OrderStatus; label: string; state: 'done' | 'current' | 'todo' };

/** The seven driver steps with what is done, what is next and what remains. */
export function checklist(status: OrderStatus): ChecklistStep[] {
  const current = ORDER_STATUSES.indexOf(status);
  return ORDER_STATUSES.flatMap((step, index) => {
    const label = STEP_LABEL[step];
    if (label === undefined) return [];
    const state = index <= current ? 'done' : index === current + 1 ? 'current' : 'todo';
    return [{ status: step, label, state }];
  });
}

/** The time window the driver works towards next: pickup until the clothes leave the dry cleaner. */
export function stopWindow(stop: DriverStop): { startsAt: Date; endsAt: Date } {
  const task = taskOf(stop.status);
  return task === 'Levering' || task === 'Ferdig'
    ? { startsAt: stop.deliveryStartsAt, endsAt: stop.deliveryEndsAt }
    : { startsAt: stop.pickupStartsAt, endsAt: stop.pickupEndsAt };
}

const osloDay = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Oslo' });

/**
 * Same rule as today_stops() and profiles_select_driver in the database: a stop is today when its
 * pickup or delivery starts today in Oslo. Only then does the database send name, address and phone.
 */
export function isToday(stop: DriverStop, now: Date = new Date()): boolean {
  const today = osloDay.format(now);
  return osloDay.format(stop.pickupStartsAt) === today || osloDay.format(stop.deliveryStartsAt) === today;
}

/** Today's stops by the time of the next task, and the later ones (already sorted by pickup). */
export function splitStops(stops: DriverStop[], now: Date = new Date()): { today: DriverStop[]; later: DriverStop[] } {
  const today = stops
    .filter((s) => isToday(s, now))
    .sort((a, b) => stopWindow(a).startsAt.getTime() - stopWindow(b).startsAt.getTime());
  return { today, later: stops.filter((s) => !isToday(s, now)) };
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
    customerName: strOrNull(value, 'customer_name'),
    addressLine: strOrNull(value, 'address_line'),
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
