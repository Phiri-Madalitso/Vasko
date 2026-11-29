// Rows from Supabase are checked here before the UI uses them (docs/stil.md: validate at the boundary).
import { ORDER_STATUSES } from './order';
import type { AvailableSlot, Order, OrderStatus, Temperature, TimeSlot, WashPreferences } from './order';

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null;
}

function str(row: Row, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new Error(`Expected string in ${key}`);
  return value;
}

function date(row: Row, key: string): Date {
  const parsed = new Date(str(row, key));
  if (Number.isNaN(parsed.getTime())) throw new Error(`Expected date in ${key}`);
  return parsed;
}

function isStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);
}

function isTemperature(value: unknown): value is Temperature {
  return value === 30 || value === 40 || value === 60;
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

export function parseOrder(value: unknown): Order {
  if (!isRow(value)) throw new Error('Expected order row');
  const status = value['status'];
  if (!isStatus(status)) throw new Error('Invalid status');
  if (value['placement'] !== 'dor') throw new Error('Invalid placement');
  return {
    id: str(value, 'id'),
    preferences: preferences(value),
    pickupSlotId: str(value, 'pickup_slot_id'),
    deliverySlotId: str(value, 'delivery_slot_id'),
    placement: 'dor',
    status,
    createdAt: date(value, 'created_at'),
  };
}

export function parseTimeSlot(value: unknown): TimeSlot {
  if (!isRow(value)) throw new Error('Expected time slot row');
  const kind = value['kind'];
  if (kind !== 'henting' && kind !== 'levering') throw new Error('Invalid slot kind');
  return { id: str(value, 'id'), kind, startsAt: date(value, 'starts_at'), endsAt: date(value, 'ends_at') };
}

export function parseAvailableSlot(value: unknown): AvailableSlot {
  const slot = parseTimeSlot(value);
  const spotsLeft = isRow(value) ? value['spots_left'] : undefined;
  if (typeof spotsLeft !== 'number' || !Number.isInteger(spotsLeft) || spotsLeft < 1) {
    throw new Error('Invalid spots_left');
  }
  return { ...slot, spotsLeft };
}
