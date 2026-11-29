import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, ORDER_STATUSES, isDraftComplete, notifiesCustomer, toCustomerStatus, toOrderRejection } from './order';
import type { TimeSlot } from './order';

const slot = (kind: TimeSlot['kind'], start: string, end: string): TimeSlot => ({
  id: `${kind}-${start}`,
  kind,
  startsAt: new Date(start),
  endsAt: new Date(end),
});

describe('toCustomerStatus', () => {
  it('maps every driver status to a customer status', () => {
    expect(ORDER_STATUSES.map(toCustomerStatus)).toEqual([
      'bestilt',
      'bestilt',
      'bestilt',
      'hentet',
      'vaskes',
      'vaskes',
      'pa_vei',
      'levert',
      'avbrutt',
    ]);
  });
});

describe('notifiesCustomer', () => {
  it('only notifies when on the way back and when delivered', () => {
    expect(ORDER_STATUSES.filter(notifiesCustomer)).toEqual(['pa_vei_til_kunde', 'levert']);
  });
});

describe('isDraftComplete', () => {
  const pickup = slot('henting', '2026-12-01T17:00:00+01:00', '2026-12-01T19:00:00+01:00');
  const delivery = slot('levering', '2026-12-04T17:00:00+01:00', '2026-12-04T19:00:00+01:00');

  it('is false for an empty draft', () => {
    expect(isDraftComplete(EMPTY_DRAFT)).toBe(false);
  });

  it('is true when everything is chosen and delivery is after pickup', () => {
    expect(
      isDraftComplete({ ...EMPTY_DRAFT, preferences: { washMode: 'bruksanvisning' }, pickupSlot: pickup, deliverySlot: delivery }),
    ).toBe(true);
  });

  it('is false when delivery starts before pickup ends', () => {
    expect(
      isDraftComplete({ ...EMPTY_DRAFT, preferences: { washMode: 'bruksanvisning' }, pickupSlot: delivery, deliverySlot: pickup }),
    ).toBe(false);
  });
});

describe('toOrderRejection', () => {
  it('recognises the database reasons', () => {
    expect(toOrderRejection('slot_full')).toBe('slot_full');
    expect(toOrderRejection('duplicate key value violates unique constraint "orders_one_open_per_pickup_slot"')).toBe('already_booked');
    expect(toOrderRejection('delivery_too_soon')).toBe('delivery_too_soon');
    expect(toOrderRejection('outside_area')).toBe('outside_area');
    expect(toOrderRejection('network down')).toBe('unknown');
  });
});
