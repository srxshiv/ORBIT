import { z } from 'zod';
import { calendarDateSchema } from './common.js';

export const activityEntrySchema = z.object({
  id: z.uuid(),
  occurredAt: z.iso.datetime(),
  actor: z.enum(['user', 'assistant', 'system']),
  /** Dotted verb, for example `task.completed`. */
  type: z.string(),
  entityType: z.string(),
  entityId: z.uuid(),
  /** The title at the time, so history stays readable after renames and deletions. */
  title: z.string(),
  data: z.record(z.string(), z.unknown()),
});
export type ActivityEntry = z.infer<typeof activityEntrySchema>;

export const listActivityQuerySchema = z.strictObject({
  goalId: z.uuid().optional(),
  projectId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.uuid().optional(),
});
export type ListActivityQuery = z.infer<typeof listActivityQuerySchema>;

export const activityListSchema = z.object({
  items: z.array(activityEntrySchema),
  nextCursor: z.uuid().nullable(),
});
export type ActivityList = z.infer<typeof activityListSchema>;

/** GET /stats/summary. Each number counts one plainly named thing; none claims to measure a life. */
export const statsSummarySchema = z.object({
  from: calendarDateSchema,
  to: calendarDateSchema,
  /** One entry per day with an accepted plan. Days without one are absent, not zero. */
  days: z.array(
    z.object({
      date: calendarDateSchema,
      planned: z.number().int().min(0),
      completed: z.number().int().min(0),
    }),
  ),
  tasksCompleted: z.number().int().min(0),
  deferrals: z.number().int().min(0),
  milestonesCompleted: z.array(
    z.object({ id: z.uuid(), title: z.string(), project: z.string(), date: calendarDateSchema }),
  ),
});
export type StatsSummary = z.infer<typeof statsSummarySchema>;
