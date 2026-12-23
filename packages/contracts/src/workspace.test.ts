import { describe, expect, it } from 'vitest';
import {
  addDays,
  createTaskSchema,
  dateRangeQuerySchema,
  daysBetween,
  eventWhenSchema,
  reorderSchema,
  updateTaskSchema,
} from './index.js';

describe('tasks', () => {
  it('needs only a title, and trims it', () => {
    expect(createTaskSchema.parse({ title: '  Call the bank ' })).toEqual({
      title: 'Call the bank',
      priority: 0,
    });
    expect(createTaskSchema.safeParse({ title: '   ' }).success).toBe(false);
  });

  it('refuses a user identifier, `done`, and an empty update', () => {
    expect(createTaskSchema.safeParse({ title: 'x', userId: 'someone' }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ status: 'done' }).success).toBe(false);
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
  });
});

describe('event times', () => {
  it('requires the end to come after the start', () => {
    const timed = { allDay: false, startDate: '2026-12-23', startTime: '10:00' } as const;
    const ok = { ...timed, endDate: '2026-12-23', endTime: '10:30' };
    expect(eventWhenSchema.safeParse(ok).success).toBe(true);
    expect(eventWhenSchema.safeParse({ ...ok, endTime: '10:00' }).success).toBe(false);
    // Past midnight is fine when the date says so.
    expect(
      eventWhenSchema.safeParse({ ...ok, endDate: '2026-12-24', endTime: '01:00' }).success,
    ).toBe(true);
  });

  it('keeps clock times off all-day events', () => {
    const allDay = { allDay: true, startDate: '2026-12-25', endDate: '2026-12-25' };
    expect(eventWhenSchema.safeParse(allDay).success).toBe(true);
    expect(eventWhenSchema.safeParse({ ...allDay, startTime: '10:00' }).success).toBe(false);
  });
});

describe('dates', () => {
  it('rejects dates that do not exist', () => {
    expect(createTaskSchema.safeParse({ title: 'x', dueOn: '2026-02-30' }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: 'x', dueOn: '2028-02-29' }).success).toBe(true);
  });

  it('counts and adds whole days across month ends and clock changes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('limits a range and its direction', () => {
    expect(dateRangeQuerySchema.safeParse({ from: '2026-12-02', to: '2026-12-01' }).success).toBe(
      false,
    );
    expect(dateRangeQuerySchema.safeParse({ from: '2026-01-01', to: '2026-12-01' }).success).toBe(
      false,
    );
  });
});

it('an order lists each item once', () => {
  const id = '01a29a02-d130-704a-b83a-bfe40fc61c6b';
  expect(reorderSchema.safeParse({ ids: [id, id] }).success).toBe(false);
});
