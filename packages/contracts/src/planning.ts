import { z } from 'zod';
import { calendarDateSchema } from './common.js';
import { taskSchema } from './workspace.js';

/** Why a task is on the plan. Every item has one, so the user can always ask "why this?". */
export const PLAN_REASONS = [
  'overdue',
  'due_today',
  'carried_over',
  'scheduled',
  'next_action',
  'user_added',
] as const;
export const planReasonSchema = z.enum(PLAN_REASONS);
export type PlanReason = z.infer<typeof planReasonSchema>;

/** What became of an item on its day. */
export const planItemStateSchema = z.enum(['planned', 'completed', 'deferred', 'removed']);
export type PlanItemState = z.infer<typeof planItemStateSchema>;

export const planItemSchema = z.object({
  id: z.uuid(),
  state: planItemStateSchema,
  reason: planReasonSchema,
  /** The reason in words, written by code from the task's own dates. */
  reasonText: z.string(),
  /** Minutes the plan counted for this item. */
  plannedMinutes: z.number().int(),
  /** True when the task had no estimate and the user's default length was used. */
  estimateAssumed: z.boolean(),
  task: taskSchema,
});
export type PlanItem = z.infer<typeof planItemSchema>;

/**
 * How the available time was worked out: working hours, minus events inside them,
 * minus the share the user keeps free.
 */
export const capacitySchema = z.object({
  workingMinutes: z.number().int().min(0),
  eventMinutes: z.number().int().min(0),
  slackMinutes: z.number().int().min(0),
  availableMinutes: z.number().int().min(0),
});
export type Capacity = z.infer<typeof capacitySchema>;

export const planSchema = z.object({
  date: calendarDateSchema,
  /** A proposal changes nothing until it is accepted. */
  status: z.enum(['proposed', 'accepted']),
  generatedBy: z.enum(['rules', 'user']),
  capacity: capacitySchema,
  items: z.array(planItemSchema),
  /** Candidates that did not fit, so nothing is dropped silently. */
  leftOut: z.array(z.object({ reasonText: z.string(), task: taskSchema })),
});
export type Plan = z.infer<typeof planSchema>;

export const planResponseSchema = z.object({ plan: planSchema.nullable() });
export type PlanResponse = z.infer<typeof planResponseSchema>;

/** Adds an existing task, or creates one for the day from a title. */
export const addPlanItemSchema = z.union([
  z.strictObject({ taskId: z.uuid() }),
  z.strictObject({ title: z.string().trim().min(1, 'Enter a title').max(200) }),
]);
export type AddPlanItemInput = z.infer<typeof addPlanItemSchema>;
