import type { CalendarDate, PartOfDay, TimeOfDay, Weekday } from '@orbit/contracts';

export interface LocalMoment {
  /** The calendar date in the given timezone. */
  date: CalendarDate;
  weekday: Weekday;
  /** Wall-clock time in the given timezone, 24-hour HH:MM. */
  time: TimeOfDay;
  hour: number;
}

const WEEKDAY_BY_LABEL: Record<string, Weekday> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
};

/**
 * Converts an instant to the calendar date and wall-clock time in a timezone.
 *
 * This is the only place "today" is derived. It uses the runtime's timezone
 * database through `Intl`, so daylight-saving rules are handled for us.
 */
export function localMoment(instant: Date, timezone: string): LocalMoment {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(instant);

  const get = (type: Intl.DateTimeFormatPartTypes): string => {
    const part = parts.find((candidate) => candidate.type === type);
    if (!part) throw new Error(`Intl did not return a "${type}" part for ${timezone}`);
    return part.value;
  };

  const weekday = WEEKDAY_BY_LABEL[get('weekday')];
  if (!weekday) throw new Error(`Unexpected weekday label "${get('weekday')}"`);

  const hour = Number(get('hour'));
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    weekday,
    time: `${get('hour')}:${get('minute')}`,
    hour,
  };
}

/** Morning 05:00–11:59, afternoon 12:00–16:59, evening 17:00–21:59, otherwise night. */
export function partOfDay(hour: number): PartOfDay {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

/** How far a timezone's clock is ahead of UTC at an instant, in milliseconds. */
function offsetAt(instant: number, timezone: string): number {
  const local = localMoment(new Date(instant), timezone);
  const minute = Math.floor(instant / 60_000) * 60_000;
  return Date.parse(`${local.date}T${local.time}:00Z`) - minute;
}

/**
 * Converts a wall-clock time in a timezone to an instant: the reverse of `localMoment`.
 *
 * Twice a year that question has no single answer, so the choice is explicit:
 *  - A time that happens twice (clocks go back) means the first occurrence.
 *  - A time that never happens (clocks go forward) moves later by the size of the
 *    gap: 01:30 on a day when 01:00 jumps to 02:00 becomes 02:30.
 */
export function localToInstant(date: CalendarDate, time: TimeOfDay, timezone: string): Date {
  const wall = Date.parse(`${date}T${time}:00Z`);
  const day = 86_400_000;
  // The offsets in force on either side of any clock change near this time.
  const before = wall - offsetAt(wall - day, timezone);
  const after = wall - offsetAt(wall + day, timezone);

  const matches = [before, after].filter(
    (instant) => instant + offsetAt(instant, timezone) === wall,
  );
  return new Date(matches.length > 0 ? Math.min(...matches) : before);
}
