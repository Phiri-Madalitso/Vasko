import type { TimeSlot } from './order';

// Built from parts because ICU versions disagree on the period after the day ("1." vs "1").
const dayParts = new Intl.DateTimeFormat('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Oslo' });
const time = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' });

function formatDay(date: Date): string {
  const parts = dayParts.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')}. ${part('month')}`;
}

/** "tirsdag 1. desember, 17:00–19:00" */
export function formatSlot(slot: TimeSlot): string {
  return `${formatDay(slot.startsAt)}, ${time.format(slot.startsAt)}–${time.format(slot.endsAt)}`;
}
