import { z } from 'zod';

/**
 * A calendar date as written on a calendar: `YYYY-MM-DD`.
 * Never converted between timezones (see docs/04-DATABASE-DESIGN.md §3).
 */
export const calendarDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected a date in YYYY-MM-DD format')
  .refine((value) => {
    // Rejects dates that do not exist: JavaScript would roll 30 February over to March.
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, 'That date does not exist');
export type CalendarDate = z.infer<typeof calendarDateSchema>;

/** A wall-clock time of day in 24-hour `HH:MM`, interpreted in the user's timezone. */
export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected a time in 24-hour HH:MM format');
export type TimeOfDay = z.infer<typeof timeOfDaySchema>;

/** True when the runtime recognises `value` as an IANA timezone name. */
export function isValidTimezone(value: string): boolean {
  if (value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** An IANA timezone name such as `Asia/Kolkata`. Offsets like `+05:30` are rejected. */
export const timezoneSchema = z
  .string()
  .refine((value) => /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(value) && isValidTimezone(value), {
    message: 'Expected an IANA timezone name such as Europe/London',
  });

/** Error body returned by the API for every failure (RFC 9457 problem details). */
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string().optional(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  requestId: z.string().optional(),
});
export type Problem = z.infer<typeof problemSchema>;

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['up', 'down']),
  version: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

/** Returned by every delete. Deletion is reversible: the matching `/restore` undoes it. */
export const deletedSchema = z.object({ id: z.uuid() });
export type Deleted = z.infer<typeof deletedSchema>;
