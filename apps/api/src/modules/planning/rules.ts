import type { CalendarDate, Capacity, PlanReason, Task } from '@orbit/contracts';

/**
 * The daily-planning rules, as pure functions: no database, no clock, no model.
 * The same inputs always give the same plan (docs/06-AI-ARCHITECTURE.md §8). In
 * Phase 4 a model chooses and explains among the same candidates, and this
 * selection remains as the fallback.
 */

export interface Interval {
  /** Milliseconds since the epoch. */
  start: number;
  end: number;
}

/** Joins overlapping intervals, so that a double-booked hour is counted once. */
function merge(intervals: Interval[]): Interval[] {
  const merged: Interval[] = [];
  for (const next of [...intervals].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && next.start <= last.end) last.end = Math.max(last.end, next.end);
    else merged.push({ ...next });
  }
  return merged;
}

const minutes = (intervals: Interval[]) =>
  Math.round(intervals.reduce((sum, { start, end }) => sum + (end - start), 0) / 60_000);

/** Working time, minus events that fall inside it, minus the share kept free. */
export function computeCapacity(
  working: Interval[],
  busy: Interval[],
  slackPercent: number,
): Capacity {
  const work = merge(working);
  const overlaps = merge(busy).flatMap((event) =>
    work.flatMap((block) => {
      const start = Math.max(event.start, block.start);
      const end = Math.min(event.end, block.end);
      return start < end ? [{ start, end }] : [];
    }),
  );
  const workingMinutes = minutes(work);
  const eventMinutes = minutes(overlaps);
  const free = workingMinutes - eventMinutes;
  const slackMinutes = Math.round((free * slackPercent) / 100);
  return { workingMinutes, eventMinutes, slackMinutes, availableMinutes: free - slackMinutes };
}

/** From most to least pressing. The order of the checklist follows it. */
const URGENCY: PlanReason[] = ['overdue', 'due_today', 'scheduled', 'carried_over', 'next_action'];

/** Suggestions beyond what already demands attention, so the list stays finishable. */
export const MAX_NEXT_ACTIONS = 3;
/** From this many postponements on, the plan says so. */
export const REPEATEDLY_DEFERRED = 3;

export interface SelectedItem {
  taskId: string;
  reason: PlanReason;
  reasonText: string;
  plannedMinutes: number;
  estimateAssumed: boolean;
}

export interface Selection {
  items: SelectedItem[];
  leftOut: { taskId: string; reasonText: string }[];
}

export function reasonFor(task: Task, today: CalendarDate): PlanReason {
  if (task.dueOn !== null && task.dueOn < today) return 'overdue';
  if (task.dueOn === today) return 'due_today';
  if (task.scheduledOn === today) return 'scheduled';
  if (task.scheduledOn !== null && task.scheduledOn < today) return 'carried_over';
  return 'next_action';
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
/** 23 December */
export const formatDay = (date: CalendarDate) => DAY.format(new Date(`${date}T00:00:00Z`));

/** Says why, using only the task's own dates. */
export function describeReason(task: Task, reason: PlanReason): string {
  const text: Record<PlanReason, string> = {
    overdue: `Was due on ${formatDay(task.dueOn ?? '1970-01-01')}`,
    due_today: 'Due today',
    scheduled: 'You scheduled it for today',
    carried_over: `Left over from ${formatDay(task.scheduledOn ?? '1970-01-01')}`,
    next_action: `Next step in ${task.project?.title ?? 'a project'}`,
    user_added: 'You added it',
  };
  const deferrals =
    task.deferralCount >= REPEATEDLY_DEFERRED ? `; deferred ${task.deferralCount} times` : '';
  return text[reason] + deferrals;
}

export function planned(task: Task, defaultMinutes: number) {
  return {
    plannedMinutes: task.estimateMinutes ?? defaultMinutes,
    estimateAssumed: task.estimateMinutes === null,
  };
}

/**
 * Chooses the day's checklist.
 *
 * Tasks are taken in order of urgency, then priority, then deadline, for as long as
 * they fit. A task that does not fit is listed as left out with the reason; smaller
 * tasks after it may still fit. On a day with no working hours there is no capacity
 * to respect, so only what the user tied to this very day is proposed.
 */
export function selectPlan(input: {
  today: CalendarDate;
  /** Everything asking for attention, plus next actions. */
  candidates: Task[];
  capacity: Capacity;
  defaultMinutes: number;
}): Selection {
  const { today, capacity, defaultMinutes } = input;
  const ranked = input.candidates
    .map((task) => ({ task, reason: reasonFor(task, today) }))
    .sort(
      (a, b) =>
        URGENCY.indexOf(a.reason) - URGENCY.indexOf(b.reason) ||
        b.task.priority - a.task.priority ||
        (a.task.dueOn ?? '9999').localeCompare(b.task.dueOn ?? '9999') ||
        a.task.id.localeCompare(b.task.id),
    );

  const dayOff = capacity.workingMinutes === 0;
  const selection: Selection = { items: [], leftOut: [] };
  let remaining = capacity.availableMinutes;
  let nextActions = 0;

  for (const { task, reason } of ranked) {
    const { plannedMinutes, estimateAssumed } = planned(task, defaultMinutes);
    const why = describeReason(task, reason);

    if (reason === 'next_action') {
      // Optional suggestions are simply not made when there is no room for them.
      if (dayOff || nextActions >= MAX_NEXT_ACTIONS || plannedMinutes > remaining) continue;
      nextActions += 1;
    } else if (dayOff && reason !== 'due_today' && reason !== 'scheduled') {
      selection.leftOut.push({ taskId: task.id, reasonText: `${why}. Today is a day off` });
      continue;
    } else if (!dayOff && plannedMinutes > remaining) {
      const length = estimateAssumed ? `about ${plannedMinutes}` : `${plannedMinutes}`;
      const left = Math.max(remaining, 0);
      selection.leftOut.push({
        taskId: task.id,
        reasonText: `${why}. Needs ${length} minutes; ${left} left in the day`,
      });
      continue;
    }

    if (!dayOff) remaining -= plannedMinutes;
    selection.items.push({
      taskId: task.id,
      reason,
      reasonText: why,
      plannedMinutes,
      estimateAssumed,
    });
  }
  return selection;
}
