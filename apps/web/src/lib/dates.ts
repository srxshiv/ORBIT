import { addDays, daysBetween, type CalendarEvent } from '@orbit/contracts';

// Calendar dates are `YYYY-MM-DD` strings and are formatted as UTC, which keeps the
// exact day whatever timezone the browser is in. "Today" always comes from the API.

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** Wednesday, 23 December 2026 */
export const longDate = (date: string) =>
  format(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** 23 Dec, with the year only when it differs from today's. */
export function shortDate(date: string, today?: string): string {
  const sameYear = !today || date.slice(0, 4) === today.slice(0, 4);
  return format(date, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

export const weekdayName = (date: string) => format(date, { weekday: 'long' });

/** Today, Tomorrow, Friday, 4 Jan: the shortest name that is unambiguous. */
export function relativeDay(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1 && days < 7) return weekdayName(date);
  return shortDate(date, today);
}

/** The same, inside a sentence: "due today", but "due Friday". */
export const dayInSentence = (date: string, today: string) =>
  relativeDay(date, today).replace(/^(Today|Tomorrow|Yesterday)$/, (name) => name.toLowerCase());

/** How long ago an instant was, in words a person would use. */
export function ago(instant: string, now = Date.now()): string {
  const days = Math.floor((now - Date.parse(instant)) / 86_400_000);
  if (days < 1) return 'less than a day ago';
  if (days === 1) return 'a day ago';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** The seven dates of the week containing `date`. `weekStartsOn`: 0 = Sunday … 6 = Saturday. */
export function weekOf(date: string, weekStartsOn: number): string[] {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const start = addDays(date, -((weekday - weekStartsOn + 7) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** Whether an event occupies any part of a day. One that ends at midnight does not reach the next. */
export function occursOn({ when }: CalendarEvent, date: string): boolean {
  if (when.startDate > date || when.endDate < date) return false;
  return when.allDay || when.endDate !== date || when.startDate === date || when.endTime > '00:00';
}

/** The event's time as seen on one of the days it touches. */
export function eventTime({ when }: CalendarEvent, date: string): string {
  if (when.allDay) return 'All day';
  const start = when.startDate === date ? when.startTime : null;
  const end = when.endDate === date ? when.endTime : null;
  if (start && end) return `${start} – ${end}`;
  if (start) return `${start} →`;
  return end ? `→ ${end}` : 'All day';
}

/** The event happening at `time` on `date`, or else the next one that day. */
export function nowAndNext(events: CalendarEvent[], date: string, time: string) {
  const timed = events.filter(({ when }) => !when.allDay);
  const at = `${date}T${time}`;
  const bounds = ({ when }: CalendarEvent) =>
    when.allDay
      ? ['', '']
      : [`${when.startDate}T${when.startTime}`, `${when.endDate}T${when.endTime}`];
  const current = timed.find((event) => {
    const [start = '', end = ''] = bounds(event);
    return start <= at && at < end;
  });
  if (current) return { kind: 'now' as const, event: current };
  const next = timed.find((event) => (bounds(event)[0] ?? '') > at);
  return next ? { kind: 'next' as const, event: next } : null;
}
