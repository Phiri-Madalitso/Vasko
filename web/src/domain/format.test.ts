import { describe, expect, it } from 'vitest';
import { formatSlot } from './format';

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
