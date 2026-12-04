import { describe, expect, it } from 'vitest';
import { formatSlot, slotParts } from './format';

describe('formatSlot', () => {
  it('formats in Norwegian and Oslo time', () => {
    const text = formatSlot({
      id: 's',
      kind: 'henting',
      startsAt: new Date('2026-12-01T16:00:00Z'),
      endsAt: new Date('2026-12-01T18:00:00Z'),
    });
    expect(text).toBe('tirsdag 1. desember, 17:00–19:00');
  });
});

describe('slotParts', () => {
  it('splits a slot into short weekday, date and hours for the time boxes', () => {
    const parts = slotParts({
      id: 's',
      kind: 'henting',
      startsAt: new Date('2026-12-01T16:00:00Z'),
      endsAt: new Date('2026-12-01T18:00:00Z'),
    });
    expect(parts).toEqual({ weekday: 'tir', date: '1. des', hours: '17–19' });
  });

  it('keeps the minutes when a slot does not start on the hour', () => {
    const parts = slotParts({
      id: 's',
      kind: 'levering',
      startsAt: new Date('2026-12-03T16:30:00Z'),
      endsAt: new Date('2026-12-03T18:00:00Z'),
    });
    expect(parts.hours).toBe('17:30–19');
  });
});
