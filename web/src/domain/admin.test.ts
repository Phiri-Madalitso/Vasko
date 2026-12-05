import { describe, expect, it } from 'vitest';
import { ADMIN_STATUS_LABEL, nextCursor, parseAdminDriver, parseAdminOrder, parseAdminOrderRow, parseDayCounts } from './admin';
import { ORDER_STATUSES } from './order';

const row = {
  id: '0b6f3c1e-7d2a-4c59-9e8b-3f1a2d4c5e6f',
  status: 'bestilt',
  customer_name: 'Kunde E',
  postal_code: '4610',
  pickup_starts_at: '2026-12-08T16:00:00Z',
  pickup_ends_at: '2026-12-08T18:00:00Z',
  delivery_starts_at: '2026-12-10T16:00:00Z',
  delivery_ends_at: '2026-12-10T18:00:00Z',
  driver_id: null,
  driver_name: null,
  created_at: '2026-12-04T12:00:00Z',
};

describe('parseAdminOrderRow', () => {
  it('reads an order without a driver', () => {
    const parsed = parseAdminOrderRow(row);
    expect(parsed.driverId).toBeNull();
    expect(parsed.customerName).toBe('Kunde E');
    expect(parsed.pickupStartsAt).toEqual(new Date('2026-12-08T16:00:00Z'));
  });

  it('rejects an unknown status', () => {
    expect(() => parseAdminOrderRow({ ...row, status: 'hacked' })).toThrow();
  });
});

describe('parseAdminOrder', () => {
  it('reads wash preferences and address for one order', () => {
    const parsed = parseAdminOrder({
      ...row,
      address_line: 'Testveien 5',
      phone: null,
      wash_mode: 'egendefinert',
      temperature: 40,
      fragrance_free: true,
      placement: 'dor',
    });
    expect(parsed.addressLine).toBe('Testveien 5');
    expect(parsed.preferences).toEqual({ washMode: 'egendefinert', temperature: 40, fragranceFree: true });
  });
});

describe('parseDayCounts and parseAdminDriver', () => {
  it('reads whole numbers and rejects anything else', () => {
    expect(parseDayCounts({ pickups: 2, deliveries: 1, unassigned: 0, open_orders: 3 }).pickups).toBe(2);
    expect(() => parseDayCounts({ pickups: '2', deliveries: 1, unassigned: 0, open_orders: 3 })).toThrow();
  });

  it('only accepts people who can drive', () => {
    const driver = { id: 'x', display_name: 'Sjåfør 1', role: 'sjafor', open_orders: 1, today_stops: 1, done_today: 0 };
    expect(parseAdminDriver(driver).name).toBe('Sjåfør 1');
    expect(() => parseAdminDriver({ ...driver, role: 'kunde' })).toThrow();
  });
});

describe('nextCursor', () => {
  it('points after the last row when the page is full', () => {
    const rows = [parseAdminOrderRow(row), parseAdminOrderRow({ ...row, id: '1b6f3c1e-7d2a-4c59-9e8b-3f1a2d4c5e6f' })];
    expect(nextCursor(rows, 2)).toEqual({ afterStarts: rows[1]?.pickupStartsAt, afterId: rows[1]?.id });
  });

  it('is null when the page is not full', () => {
    expect(nextCursor([parseAdminOrderRow(row)], 50)).toBeNull();
  });
});

describe('ADMIN_STATUS_LABEL', () => {
  it('has a Norwegian label for every status', () => {
    for (const status of ORDER_STATUSES) expect(ADMIN_STATUS_LABEL[status]).toMatch(/\S/);
  });
});
