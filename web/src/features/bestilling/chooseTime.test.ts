import { describe, expect, it } from 'vitest';
import { formatSlot } from '../../domain/format';
import type { TimeSlot } from '../../domain/order';

function slot(kind: TimeSlot['kind'], start: string, end: string): TimeSlot {
  return { id: `${kind}-${start}`, kind, startsAt: new Date(start), endsAt: new Date(end) };
}

describe('formatSlot', () => {
  it('formats a weekday slot in Norwegian', () => {
    const s = slot('henting', '2026-12-01T17:00:00+01:00', '2026-12-01T19:00:00+01:00');
    expect(formatSlot(s)).toBe('tirsdag 1. desember, 17:00–19:00');
  });

  it('uses Oslo time regardless of local timezone', () => {
    const s = slot('levering', '2026-12-03T16:00:00+00:00', '2026-12-03T18:00:00+00:00');
    // 16:00 UTC = 17:00 Oslo (CET)
    expect(formatSlot(s)).toBe('torsdag 3. desember, 17:00–19:00');
  });
});
