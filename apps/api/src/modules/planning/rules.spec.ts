import type { Capacity, Task } from '@orbit/contracts';
import { computeCapacity, type Interval, MAX_NEXT_ACTIONS, selectPlan } from './rules.js';

const TODAY = '2026-12-23';
let n = 0;

function task(overrides: Partial<Task> = {}): Task {
  n += 1;
  return {
    id: `01a29a02-d130-704a-b83a-${String(n).padStart(12, '0')}`,
    title: `Task ${n}`,
    notes: null,
    status: 'todo',
    priority: 0,
    dueOn: null,
    scheduledOn: null,
    estimateMinutes: 30,
    deferralCount: 0,
    project: null,
    milestoneId: null,
    completedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

const capacity = (availableMinutes: number, workingMinutes = 480): Capacity => ({
  workingMinutes,
  eventMinutes: 0,
  slackMinutes: 0,
  availableMinutes,
});
const hours = (start: number, end: number): Interval => ({
  start: start * 3_600_000,
  end: end * 3_600_000,
});
const select = (candidates: Task[], cap = capacity(480)) =>
  selectPlan({ today: TODAY, candidates, capacity: cap, defaultMinutes: 45 });

describe('computeCapacity', () => {
  it('subtracts events, then keeps a share free', () => {
    expect(computeCapacity([hours(9, 17)], [hours(10, 12)], 25)).toEqual({
      workingMinutes: 480,
      eventMinutes: 120,
      slackMinutes: 90,
      availableMinutes: 270,
    });
  });

  it('counts overlapping events once and ignores time outside working hours', () => {
    const busy = [hours(10, 11), hours(10.5, 11.5), hours(7, 9.5), hours(18, 20)];
    expect(computeCapacity([hours(9, 17)], busy, 0).eventMinutes).toBe(120);
  });

  it('handles split days, a fully booked day and a day off', () => {
    expect(computeCapacity([hours(9, 12), hours(14, 18)], [hours(11, 15)], 0)).toMatchObject({
      workingMinutes: 420,
      eventMinutes: 120,
    });
    expect(computeCapacity([hours(9, 17)], [hours(8, 18)], 25).availableMinutes).toBe(0);
    expect(computeCapacity([], [hours(8, 18)], 25)).toEqual({
      workingMinutes: 0,
      eventMinutes: 0,
      slackMinutes: 0,
      availableMinutes: 0,
    });
  });
});

describe('selectPlan', () => {
  it('orders by urgency, then priority, and explains each choice', () => {
    const next = task({ project: { id: 'p', title: 'Portfolio' } });
    const carried = task({ scheduledOn: '2026-12-21' });
    const scheduledLow = task({ scheduledOn: TODAY, priority: 1 });
    const scheduledHigh = task({ scheduledOn: TODAY, priority: 3 });
    const due = task({ dueOn: TODAY });
    const overdue = task({ dueOn: '2026-12-20', deferralCount: 4 });

    const { items } = select([next, carried, scheduledLow, scheduledHigh, due, overdue]);
    expect(items.map((item) => item.taskId)).toEqual(
      [overdue, due, scheduledHigh, scheduledLow, carried, next].map((t) => t.id),
    );
    expect(items.map((item) => item.reasonText)).toEqual([
      'Was due on 20 December; deferred 4 times',
      'Due today',
      'You scheduled it for today',
      'You scheduled it for today',
      'Left over from 21 December',
      'Next step in Portfolio',
    ]);
  });

  it('never plans more than fits, and says what was left out and why', () => {
    const big = task({ dueOn: TODAY, estimateMinutes: 240 });
    const tooBig = task({ scheduledOn: TODAY, priority: 3, estimateMinutes: 90 });
    const small = task({ scheduledOn: TODAY, estimateMinutes: 45 });

    const { items, leftOut } = select([big, tooBig, small], capacity(300));
    expect(items.map((item) => item.taskId)).toEqual([big.id, small.id]);
    expect(items.reduce((sum, item) => sum + item.plannedMinutes, 0)).toBeLessThanOrEqual(300);
    expect(leftOut).toEqual([
      {
        taskId: tooBig.id,
        reasonText: 'You scheduled it for today. Needs 90 minutes; 60 left in the day',
      },
    ]);
  });

  it('marks an assumed length as an assumption', () => {
    const { items } = select([task({ dueOn: TODAY, estimateMinutes: null })]);
    expect(items[0]).toMatchObject({ plannedMinutes: 45, estimateAssumed: true });
  });

  it('on a day off proposes only what was tied to this day', () => {
    const scheduled = task({ scheduledOn: TODAY });
    const overdue = task({ dueOn: '2026-12-01' });
    const next = task({ project: { id: 'p', title: 'P' } });
    const { items, leftOut } = select([scheduled, overdue, next], capacity(0, 0));
    expect(items.map((item) => item.taskId)).toEqual([scheduled.id]);
    expect(leftOut[0]?.reasonText).toBe('Was due on 1 December. Today is a day off');
    expect(leftOut).toHaveLength(1);
  });

  it('limits optional suggestions', () => {
    const next = Array.from({ length: 6 }, (_, i) =>
      task({ project: { id: `p${i}`, title: `P${i}` } }),
    );
    expect(select(next).items).toHaveLength(MAX_NEXT_ACTIONS);
  });

  it('an empty day gives an empty plan, not an invented one', () => {
    expect(select([])).toEqual({ items: [], leftOut: [] });
  });
});
