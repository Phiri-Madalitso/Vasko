import { describe, expect, it } from 'vitest';
import { parseAvailableSlot, parseOrder, parseTimeSlot } from './parse';

const row = {
  id: 'o1',
  wash_mode: 'egendefinert',
  temperature: 40,
  fragrance_free: true,
  pickup_slot_id: 'p1',
  delivery_slot_id: 'd1',
  placement: 'dor',
  status: 'hentet',
  created_at: '2026-11-29T15:00:00Z',
};

describe('parseOrder', () => {
  it('parses a valid row', () => {
    const order = parseOrder(row);
    expect(order.preferences).toEqual({ washMode: 'egendefinert', temperature: 40, fragranceFree: true });
    expect(order.status).toBe('hentet');
  });

  it('rejects an unknown status', () => {
    expect(() => parseOrder({ ...row, status: 'tapt' })).toThrow();
  });

  it('rejects custom mode without temperature', () => {
    expect(() => parseOrder({ ...row, temperature: null })).toThrow();
  });
});

describe('parseTimeSlot', () => {
  it('rejects an unknown kind', () => {
    expect(() =>
      parseTimeSlot({ id: 's', kind: 'annet', starts_at: '2026-12-01T16:00:00Z', ends_at: '2026-12-01T18:00:00Z' }),
    ).toThrow();
  });
});

describe('parseAvailableSlot', () => {
  const slot = { id: 's', kind: 'henting', starts_at: '2026-12-01T16:00:00Z', ends_at: '2026-12-01T18:00:00Z' };

  it('keeps the number of spots left', () => {
    expect(parseAvailableSlot({ ...slot, spots_left: 2 }).spotsLeft).toBe(2);
  });

  it('rejects a full slot', () => {
    expect(() => parseAvailableSlot({ ...slot, spots_left: 0 })).toThrow();
  });
});
