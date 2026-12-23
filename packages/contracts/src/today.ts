import { z } from 'zod';
import { calendarDateSchema, timeOfDaySchema } from './common.js';
import { planSchema } from './planning.js';
import { weekdaySchema } from './settings.js';
import { eventSchema, goalSchema, taskSchema } from './workspace.js';

export const partOfDaySchema = z.enum(['morning', 'afternoon', 'evening', 'night']);
export type PartOfDay = z.infer<typeof partOfDaySchema>;

/**
 * GET /api/v1/today — the server's view of "today" for the signed-in user.
 * Computed on the server from the user's timezone; the browser clock is not trusted for this.
 */
export const todayResponseSchema = z.object({
  /** The user's local calendar date. */
  date: calendarDateSchema,
  weekday: weekdaySchema,
  /** The user's local wall-clock time when the response was produced. */
  localTime: timeOfDaySchema,
  partOfDay: partOfDaySchema,
  timezone: z.string(),
  name: z.string(),
  /** Today's events, all-day first, then by start time. */
  events: z.array(eventSchema),
  plan: planSchema.nullable(),
  /** Open tasks that are overdue, due today or scheduled for today but not on the plan. */
  notOnPlan: z.array(taskSchema),
  /** Active goals, least recently touched first. */
  goals: z.array(goalSchema),
});
export type TodayResponse = z.infer<typeof todayResponseSchema>;
