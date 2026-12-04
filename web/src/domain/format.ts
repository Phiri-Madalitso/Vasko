import type { TimeSlot } from './order';

/** A slot or any other start and end, e.g. the window of a driver's stop. */
export type TimeWindow = Pick<TimeSlot, 'startsAt' | 'endsAt'>;

// Built from parts because ICU versions disagree on the period after the day ("1." vs "1").
const dayParts = new Intl.DateTimeFormat('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Oslo' });
const time = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' });

function formatDay(date: Date): string {
  const parts = dayParts.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')}. ${part('month')}`;
}

/** "tirsdag 1. desember, 17:00–19:00" */
export function formatSlot(slot: TimeSlot | TimeWindow): string {
  return `${formatDay(slot.startsAt)}, ${time.format(slot.startsAt)}–${time.format(slot.endsAt)}`;
}

const shortParts = new Intl.DateTimeFormat('nb-NO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Oslo' });
const clockParts = new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Oslo' });

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return (parts.find((p) => p.type === type)?.value ?? '').replace(/\.$/, '');
}

/** "17", or "17:30" when the slot does not start on the hour. */
function shortClock(date: Date): string {
  const parts = clockParts.formatToParts(date);
  const minute = part(parts, 'minute');
  return minute === '00' ? part(parts, 'hour') : `${part(parts, 'hour')}:${minute}`;
}

export type SlotParts = { weekday: string; date: string; hours: string };

/** The three lines of a time box: "tir", "1. des", "17–19". */
export function slotParts(slot: TimeSlot | TimeWindow): SlotParts {
  const parts = shortParts.formatToParts(slot.startsAt);
  return {
    weekday: part(parts, 'weekday'),
    date: `${part(parts, 'day')}. ${part(parts, 'month')}`,
    hours: `${shortClock(slot.startsAt)}–${shortClock(slot.endsAt)}`,
  };
}
