import { describe, expect, it } from 'vitest';
import { checklist, isToday, nextStatus, parseDriverStop, splitStops, stopWindow } from './driver';
import type { DriverStop } from './driver';
import type { OrderStatus } from './order';

// 4 December 2026, 12:00 in Oslo (UTC+1).
const NOON = new Date('2026-12-04T11:00:00Z');

function stop(id: string, status: OrderStatus, pickup: string, delivery: string): DriverStop {
  const hours = (iso: string, h: number) => new Date(new Date(iso).getTime() + h * 3_600_000);
  return {
    id,
    status,
    customerName: 'Kunde',
    addressLine: 'Testveien 1',
    postalCode: '4610',
    phone: null,
    lat: null,
    lng: null,
    pickupStartsAt: new Date(pickup),
    pickupEndsAt: hours(pickup, 2),
    deliveryStartsAt: new Date(delivery),
    deliveryEndsAt: hours(delivery, 2),
  };
}

describe('isToday', () => {
  it('is true when the pickup is today in Oslo', () => {
    expect(isToday(stop('a', 'bestilt', '2026-12-04T16:00:00Z', '2026-12-06T16:00:00Z'), NOON)).toBe(true);
  });

  it('is true when only the delivery is today', () => {
    expect(isToday(stop('a', 'levert_renseri', '2026-12-02T16:00:00Z', '2026-12-04T16:00:00Z'), NOON)).toBe(true);
  });

  it('is false when neither slot is today', () => {
    expect(isToday(stop('a', 'bestilt', '2026-12-08T16:00:00Z', '2026-12-10T16:00:00Z'), NOON)).toBe(false);
  });

  it('uses the Oslo date, not UTC, around midnight', () => {
    // 23:30 UTC on 4 December is 00:30 on 5 December in Oslo.
    const lateSlot = stop('a', 'bestilt', '2026-12-04T23:30:00Z', '2026-12-07T16:00:00Z');
    expect(isToday(lateSlot, NOON)).toBe(false);
    expect(isToday(lateSlot, new Date('2026-12-05T08:00:00Z'))).toBe(true);
  });
});

describe('splitStops', () => {
  it('puts today first by the time of the next task and keeps later stops apart', () => {
    const deliveryToday = stop('levering', 'hentet_fra_renseri', '2026-12-02T16:00:00Z', '2026-12-04T09:00:00Z');
    const pickupToday = stop('henting', 'bestilt', '2026-12-04T16:00:00Z', '2026-12-06T16:00:00Z');
    const later = stop('senere', 'bestilt', '2026-12-08T16:00:00Z', '2026-12-10T16:00:00Z');
    const { today, later: rest } = splitStops([later, pickupToday, deliveryToday], NOON);
    expect(today.map((s) => s.id)).toEqual(['levering', 'henting']);
    expect(rest.map((s) => s.id)).toEqual(['senere']);
  });
});

describe('stopWindow', () => {
  it('uses the pickup slot until the clothes are back from the dry cleaner', () => {
    const s = stop('a', 'levert_renseri', '2026-12-02T16:00:00Z', '2026-12-04T16:00:00Z');
    expect(stopWindow(s).startsAt).toEqual(s.pickupStartsAt);
  });

  it('uses the delivery slot once the driver has collected from the dry cleaner', () => {
    const s = stop('a', 'hentet_fra_renseri', '2026-12-02T16:00:00Z', '2026-12-04T16:00:00Z');
    expect(stopWindow(s).startsAt).toEqual(s.deliveryStartsAt);
  });
});

describe('nextStatus', () => {
  it('moves one step and stops at levert', () => {
    expect(nextStatus('bestilt')).toBe('sett');
    expect(nextStatus('pa_vei_til_kunde')).toBe('levert');
    expect(nextStatus('levert')).toBeNull();
    expect(nextStatus('avbrutt')).toBeNull();
  });
});

describe('parseDriverStop', () => {
  it('accepts a later stop where name, address and phone are hidden', () => {
    const parsed = parseDriverStop({
      id: 'x',
      status: 'bestilt',
      customer_name: null,
      address_line: null,
      postal_code: '4610',
      phone: null,
      lat: null,
      lng: null,
      pickup_starts_at: '2026-12-08T16:00:00Z',
      pickup_ends_at: '2026-12-08T18:00:00Z',
      delivery_starts_at: '2026-12-10T16:00:00Z',
      delivery_ends_at: '2026-12-10T18:00:00Z',
    });
    expect(parsed.customerName).toBeNull();
    expect(parsed.addressLine).toBeNull();
  });

  it('rejects an unknown status', () => {
    expect(() => parseDriverStop({ status: 'hacked' })).toThrow();
  });
});

describe('checklist', () => {
  it('marks steps up to the current status as done and the next one as current', () => {
    const steps = checklist('hentet');
    expect(steps.map((s) => s.status)).toEqual([
      'sett', 'pa_vei_til_henting', 'hentet', 'levert_renseri', 'hentet_fra_renseri', 'pa_vei_til_kunde', 'levert',
    ]);
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'done', 'current', 'todo', 'todo', 'todo']);
  });

  it('has nothing current when the order is delivered', () => {
    expect(checklist('levert').every((s) => s.state === 'done')).toBe(true);
  });
});
