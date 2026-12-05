import { describe, expect, it } from 'vitest';
import type { Order, OrderStatus } from '../../domain/order';
import { pickActiveOrder, stepNumber, trackingSteps } from './overview';

const order = (id: string, status: OrderStatus, createdAt: string): Order => ({
  id,
  preferences: { washMode: 'bruksanvisning' },
  pickupSlotId: 'p',
  deliverySlotId: 'd',
  placement: 'dor',
  status,
  createdAt: new Date(createdAt),
});

describe('pickActiveOrder', () => {
  it('returns null when there are no orders', () => {
    expect(pickActiveOrder([])).toBeNull();
  });

  it('ignores delivered and cancelled orders', () => {
    const orders = [order('a', 'levert', '2026-12-02'), order('b', 'avbrutt', '2026-12-01')];
    expect(pickActiveOrder(orders)).toBeNull();
  });

  it('returns the newest open order', () => {
    const orders = [order('old', 'hentet', '2026-12-01'), order('new', 'bestilt', '2026-12-03'), order('done', 'levert', '2026-12-04')];
    expect(pickActiveOrder(orders)?.id).toBe('new');
  });
});

describe('stepNumber', () => {
  it('counts the customer steps from one to five', () => {
    expect(stepNumber('sett')).toBe(1);
    expect(stepNumber('hentet')).toBe(2);
    expect(stepNumber('hentet_fra_renseri')).toBe(3);
    expect(stepNumber('pa_vei_til_kunde')).toBe(4);
    expect(stepNumber('levert')).toBe(5);
  });

  it('is null for a cancelled order', () => {
    expect(stepNumber('avbrutt')).toBeNull();
  });
});

describe('trackingSteps', () => {
  it('marks earlier steps done, the current step current and the rest todo', () => {
    expect(trackingSteps('levert_renseri').map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo', 'todo']);
  });

  it('marks every step done when delivered', () => {
    expect(trackingSteps('levert').map((s) => s.state)).toEqual(['done', 'done', 'done', 'done', 'done']);
  });

  it('labels the steps in Norwegian and flags the ones that send a notification', () => {
    expect(trackingSteps('bestilt').map((s) => [s.label, s.notifies])).toEqual([
      ['Bestilt', false],
      ['Hentet', false],
      ['Vaskes', false],
      ['På vei til deg', true],
      ['Levert', true],
    ]);
  });
});
