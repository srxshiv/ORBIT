import { z } from 'zod';
import { timeOfDaySchema } from './common.js';

export const themeSchema = z.enum(['system', 'light', 'dark']);
export type Theme = z.infer<typeof themeSchema>;

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const weekdaySchema = z.enum(WEEKDAYS);
export type Weekday = z.infer<typeof weekdaySchema>;

/** One block of working time within a day. `start` must be earlier than `end`. */
export const workingIntervalSchema = z
  .object({ start: timeOfDaySchema, end: timeOfDaySchema })
  .refine((interval) => interval.start < interval.end, {
    message: 'Start must be earlier than end',
    path: ['end'],
  });
export type WorkingInterval = z.infer<typeof workingIntervalSchema>;

/**
 * Working time per weekday. An empty list means a day off.
 * A list (not a single interval) so that split days can be supported later.
 */
export const workingHoursSchema = z.object({
  mon: z.array(workingIntervalSchema).max(4),
  tue: z.array(workingIntervalSchema).max(4),
  wed: z.array(workingIntervalSchema).max(4),
  thu: z.array(workingIntervalSchema).max(4),
  fri: z.array(workingIntervalSchema).max(4),
  sat: z.array(workingIntervalSchema).max(4),
  sun: z.array(workingIntervalSchema).max(4),
});
export type WorkingHours = z.infer<typeof workingHoursSchema>;

const weekday9to5: WorkingInterval[] = [{ start: '09:00', end: '17:00' }];

/** Defaults applied when a user has not chosen settings. Shown to the user as assumptions. */
export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  weekStartsOn: 1,
  workingHours: {
    mon: weekday9to5,
    tue: weekday9to5,
    wed: weekday9to5,
    thu: weekday9to5,
    fri: weekday9to5,
    sat: [],
    sun: [],
  },
  dailyCheckinTime: '08:00',
  quietHoursStart: '21:00',
  quietHoursEnd: '07:00',
  defaultTaskMinutes: 30,
  planningSlackPercent: 25,
};

export const userSettingsSchema = z.object({
  theme: themeSchema,
  /** 0 = Sunday … 6 = Saturday. */
  weekStartsOn: z.number().int().min(0).max(6),
  workingHours: workingHoursSchema,
  /** Local time at which ORBIT prepares the day's plan. Null turns the check-in off. */
  dailyCheckinTime: timeOfDaySchema.nullable(),
  /** Quiet hours may wrap past midnight (for example 21:00 to 07:00). Both null turns them off. */
  quietHoursStart: timeOfDaySchema.nullable(),
  quietHoursEnd: timeOfDaySchema.nullable(),
  /** Used when a task has no estimate. */
  defaultTaskMinutes: z.number().int().min(5).max(480),
  /** Share of working time deliberately left unplanned. */
  planningSlackPercent: z.number().int().min(0).max(80),
});
export type UserSettings = z.infer<typeof userSettingsSchema>;

/** PATCH /api/v1/me/settings — any subset of settings. Unknown keys are rejected. */
export const updateSettingsSchema = userSettingsSchema
  .partial()
  .strict()
  .refine(
    (value) => {
      const hasStart = 'quietHoursStart' in value;
      const hasEnd = 'quietHoursEnd' in value;
      if (!hasStart && !hasEnd) return true;
      // Quiet hours are set or cleared as a pair.
      return (
        hasStart && hasEnd && (value.quietHoursStart === null) === (value.quietHoursEnd === null)
      );
    },
    {
      message: 'Quiet hours start and end must be set or cleared together',
      path: ['quietHoursEnd'],
    },
  );
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
