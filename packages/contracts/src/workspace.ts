import { z } from 'zod';
import { calendarDateSchema, timeOfDaySchema } from './common.js';

const titleSchema = z.string().trim().min(1, 'Enter a title').max(200);
const longTextSchema = z.string().trim().max(5000);

/** An update must change something, and may not carry fields the schema does not know. */
const atLeastOneField = (value: object) => Object.keys(value).length > 0;
const NOTHING_TO_UPDATE = { message: 'Provide at least one field to update' };

// ── Progress ────────────────────────────────────────────────────────────────

/**
 * Counts, computed from rows whenever they are read. There is no stored percentage:
 * the interface states what was counted ("4 of 9 milestones"). Cancelled and
 * deleted items are not counted.
 */
export const progressSchema = z.object({
  milestonesTotal: z.number().int().min(0),
  milestonesCompleted: z.number().int().min(0),
  tasksTotal: z.number().int().min(0),
  tasksCompleted: z.number().int().min(0),
});
export type Progress = z.infer<typeof progressSchema>;

// ── Goals ───────────────────────────────────────────────────────────────────

export const GOAL_AREAS = [
  'career',
  'business',
  'learning',
  'health',
  'finance',
  'personal',
  'other',
] as const;
export const goalAreaSchema = z.enum(GOAL_AREAS);
export type GoalArea = z.infer<typeof goalAreaSchema>;

export const GOAL_STATUSES = ['active', 'paused', 'achieved', 'abandoned'] as const;
export const goalStatusSchema = z.enum(GOAL_STATUSES);
export type GoalStatus = z.infer<typeof goalStatusSchema>;

export const goalSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  area: goalAreaSchema,
  status: goalStatusSchema,
  targetDate: calendarDateSchema.nullable(),
  progress: progressSchema,
  /** When something last happened to the goal or anything under it. */
  lastActivityAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Goal = z.infer<typeof goalSchema>;

export const createGoalSchema = z.strictObject({
  title: titleSchema,
  description: longTextSchema.nullish(),
  area: goalAreaSchema.default('personal'),
  targetDate: calendarDateSchema.nullish(),
});
export type CreateGoalInput = z.infer<typeof createGoalSchema>;

export const updateGoalSchema = z
  .strictObject({
    title: titleSchema,
    description: longTextSchema.nullable(),
    area: goalAreaSchema,
    status: goalStatusSchema,
    targetDate: calendarDateSchema.nullable(),
  })
  .partial()
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;

// ── Projects ────────────────────────────────────────────────────────────────

export const PROJECT_STATUSES = ['planned', 'active', 'paused', 'completed', 'archived'] as const;
export const projectStatusSchema = z.enum(PROJECT_STATUSES);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

const refSchema = z.object({ id: z.uuid(), title: z.string() });

export const projectSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  status: projectStatusSchema,
  goal: refSchema.nullable(),
  startDate: calendarDateSchema.nullable(),
  targetDate: calendarDateSchema.nullable(),
  progress: progressSchema,
  createdAt: z.iso.datetime(),
});
export type Project = z.infer<typeof projectSchema>;

export const createProjectSchema = z.strictObject({
  title: titleSchema,
  description: longTextSchema.nullish(),
  status: projectStatusSchema.default('active'),
  goalId: z.uuid().nullish(),
  startDate: calendarDateSchema.nullish(),
  targetDate: calendarDateSchema.nullish(),
});
export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z
  .strictObject({
    title: titleSchema,
    description: longTextSchema.nullable(),
    status: projectStatusSchema,
    goalId: z.uuid().nullable(),
    startDate: calendarDateSchema.nullable(),
    targetDate: calendarDateSchema.nullable(),
  })
  .partial()
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

// ── Milestones ──────────────────────────────────────────────────────────────

export const milestoneSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  title: z.string(),
  dueOn: calendarDateSchema.nullable(),
  position: z.number().int(),
  completedAt: z.iso.datetime().nullable(),
  tasksTotal: z.number().int().min(0),
  tasksCompleted: z.number().int().min(0),
});
export type Milestone = z.infer<typeof milestoneSchema>;

export const createMilestoneSchema = z.strictObject({
  title: titleSchema,
  dueOn: calendarDateSchema.nullish(),
});
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;

export const updateMilestoneSchema = z
  .strictObject({ title: titleSchema, dueOn: calendarDateSchema.nullable() })
  .partial()
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;

/** A complete new order: every current identifier, exactly once. */
export const reorderSchema = z.strictObject({
  ids: z
    .array(z.uuid())
    .min(1)
    .max(200)
    .refine((ids) => new Set(ids).size === ids.length, 'Each item may appear only once'),
});
export type ReorderInput = z.infer<typeof reorderSchema>;

// ── Tasks ───────────────────────────────────────────────────────────────────

export const TASK_STATUSES = ['todo', 'in_progress', 'done', 'cancelled'] as const;
export const taskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

/** 0 none, 1 low, 2 medium, 3 high. */
export const prioritySchema = z.number().int().min(0).max(3);

export const taskSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  notes: z.string().nullable(),
  status: taskStatusSchema,
  priority: prioritySchema,
  /** The deadline. Deferring a task never changes it. */
  dueOn: calendarDateSchema.nullable(),
  /** The day the user intends to do it. */
  scheduledOn: calendarDateSchema.nullable(),
  /** Null means unknown, not zero. */
  estimateMinutes: z.number().int().nullable(),
  deferralCount: z.number().int().min(0),
  project: refSchema.nullable(),
  milestoneId: z.uuid().nullable(),
  completedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Task = z.infer<typeof taskSchema>;

const estimateSchema = z.number().int().min(5).max(1440);

export const createTaskSchema = z.strictObject({
  title: titleSchema,
  notes: longTextSchema.nullish(),
  priority: prioritySchema.default(0),
  dueOn: calendarDateSchema.nullish(),
  scheduledOn: calendarDateSchema.nullish(),
  estimateMinutes: estimateSchema.nullish(),
  projectId: z.uuid().nullish(),
  milestoneId: z.uuid().nullish(),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

/** Completing, reopening and deferring have their own operations; `done` is not settable here. */
export const updateTaskSchema = z
  .strictObject({
    title: titleSchema,
    notes: longTextSchema.nullable(),
    status: z.enum(['todo', 'in_progress', 'cancelled']),
    priority: prioritySchema,
    dueOn: calendarDateSchema.nullable(),
    scheduledOn: calendarDateSchema.nullable(),
    estimateMinutes: estimateSchema.nullable(),
    projectId: z.uuid().nullable(),
    milestoneId: z.uuid().nullable(),
  })
  .partial()
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const deferTaskSchema = z.strictObject({ to: calendarDateSchema });
export type DeferTaskInput = z.infer<typeof deferTaskSchema>;

export const TASK_VIEWS = ['inbox', 'upcoming', 'open', 'done'] as const;
export const taskViewSchema = z.enum(TASK_VIEWS);
export type TaskView = z.infer<typeof taskViewSchema>;

/** GET /tasks. `inbox` is open tasks with no project; `upcoming` has a due or scheduled day. */
export const listTasksQuerySchema = z.strictObject({
  view: taskViewSchema.default('open'),
  projectId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  cursor: z.uuid().optional(),
});
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;

// ── Events ──────────────────────────────────────────────────────────────────

/**
 * When an event happens, always in the user's own calendar and clock.
 *
 * All-day events are calendar dates (`endDate` is the last day, inclusive) and are
 * never converted between timezones. Timed events are entered as local wall-clock
 * times; the server converts them to instants using the user's saved timezone.
 */
const eventWhenShape = z.discriminatedUnion('allDay', [
  z.strictObject({
    allDay: z.literal(true),
    startDate: calendarDateSchema,
    endDate: calendarDateSchema,
  }),
  z.strictObject({
    allDay: z.literal(false),
    startDate: calendarDateSchema,
    startTime: timeOfDaySchema,
    endDate: calendarDateSchema,
    endTime: timeOfDaySchema,
  }),
]);

/** What a user may enter. The end must come after the start. */
export const eventWhenSchema = eventWhenShape.refine(
  (when) =>
    when.allDay
      ? when.startDate <= when.endDate
      : `${when.startDate}T${when.startTime}` < `${when.endDate}T${when.endTime}`,
  { message: 'The end must be after the start', path: ['endDate'] },
);
export type EventWhen = z.infer<typeof eventWhenSchema>;

export const eventSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  // Not the refined schema: when clocks go back, an event can end at an earlier
  // wall-clock time than it started. The server compares the actual instants.
  when: eventWhenShape,
});
export type CalendarEvent = z.infer<typeof eventSchema>;

export const createEventSchema = z.strictObject({
  title: titleSchema,
  description: longTextSchema.nullish(),
  location: z.string().trim().max(300).nullish(),
  when: eventWhenSchema,
});
export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .strictObject({
    title: titleSchema,
    description: longTextSchema.nullable(),
    location: z.string().trim().max(300).nullable(),
    when: eventWhenSchema,
  })
  .partial()
  .refine(atLeastOneField, NOTHING_TO_UPDATE);
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

/** Whole days between two calendar dates. Works on the dates alone, so no timezone is involved. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** The calendar date `days` after `date`. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

const MAX_RANGE_DAYS = 92;

/** An inclusive range of calendar dates, as used by the calendar and statistics. */
export const dateRangeQuerySchema = z
  .strictObject({ from: calendarDateSchema, to: calendarDateSchema })
  .refine((range) => range.from <= range.to, { message: 'Must not be before "from"', path: ['to'] })
  .refine((range) => daysBetween(range.from, range.to) < MAX_RANGE_DAYS, {
    message: `The range may cover at most ${MAX_RANGE_DAYS} days`,
    path: ['to'],
  });
export type DateRangeQuery = z.infer<typeof dateRangeQuerySchema>;

// ── Lists ───────────────────────────────────────────────────────────────────

export const goalListSchema = z.object({ items: z.array(goalSchema) });
export const projectListSchema = z.object({ items: z.array(projectSchema) });
export const milestoneListSchema = z.object({ items: z.array(milestoneSchema) });
export const taskListSchema = z.object({
  items: z.array(taskSchema),
  nextCursor: z.uuid().nullable(),
});
export type TaskList = z.infer<typeof taskListSchema>;

/** GET /events: events in the range, plus open tasks scheduled or due on those days. */
export const calendarResponseSchema = z.object({
  events: z.array(eventSchema),
  tasks: z.array(taskSchema),
});
export type CalendarResponse = z.infer<typeof calendarResponseSchema>;
