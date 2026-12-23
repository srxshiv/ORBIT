import type { CalendarDate } from '@orbit/contracts';

// Prisma represents a SQL `date` as a JavaScript Date at midnight UTC. These two
// functions are the only place that representation is handled; everywhere else a
// calendar date is a `YYYY-MM-DD` string.

export function toDbDate(date: CalendarDate): Date;
export function toDbDate(date: CalendarDate | null): Date | null;
export function toDbDate(date: CalendarDate | null | undefined): Date | null | undefined;
export function toDbDate(date: CalendarDate | null | undefined): Date | null | undefined {
  return date ? new Date(`${date}T00:00:00Z`) : date === undefined ? undefined : null;
}

export function fromDbDate(value: Date): CalendarDate;
export function fromDbDate(value: Date | null): CalendarDate | null;
export function fromDbDate(value: Date | null): CalendarDate | null {
  return value ? value.toISOString().slice(0, 10) : null;
}
