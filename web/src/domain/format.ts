import type { TimeSlot } from './order';

const day = new Intl.DateTimeFormat('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Oslo' });
const time = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' });

/** "tirsdag 1. desember, 17:00–19:00" */
export function formatSlot(slot: TimeSlot): string {
  return `${day.format(slot.startsAt)}, ${time.format(slot.startsAt)}–${time.format(slot.endsAt)}`;
}
