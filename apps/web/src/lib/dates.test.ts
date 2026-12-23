import type { CalendarEvent } from '@orbit/contracts';
import { describe, expect, it } from 'vitest';
import { ago, duration, eventTime, nowAndNext, occursOn, relativeDay, weekOf } from './dates';

const event = (startDate: string, startTime: string, endDate: string, endTime: string) =>
  ({
    id: startTime,
    title: startTime,
    description: null,
    location: null,
    when: { allDay: false, startDate, startTime, endDate, endTime },
  }) satisfies CalendarEvent;

describe('relativeDay', () => {
  it('names nearby days and falls back to the date', () => {
    const names = ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-26', '2026-12-30'];
    expect(names.map((date) => relativeDay(date, '2026-12-23'))).toEqual([
      'Yesterday',
      'Today',
      'Tomorrow',
      'Saturday',
      '30 Dec',
    ]);
    expect(relativeDay('2027-01-04', '2026-12-23')).toBe('4 Jan 2027');
  });
});

describe('weekOf', () => {
  it('starts on the chosen weekday and crosses month and year ends', () => {
    expect(weekOf('2026-12-23', 1)[0]).toBe('2026-12-21');
    expect(weekOf('2026-12-23', 0)[0]).toBe('2026-12-20');
    expect(weekOf('2026-12-20', 1)[0]).toBe('2026-12-14');
    expect(weekOf('2027-01-01', 1)).toContain('2026-12-31');
  });
});

describe('events', () => {
  const late = event('2026-12-23', '23:30', '2026-12-24', '00:30');
  const untilMidnight = event('2026-12-23', '20:00', '2026-12-24', '00:00');

  it('span the days they touch', () => {
    expect(occursOn(late, '2026-12-24')).toBe(true);
    expect(occursOn(untilMidnight, '2026-12-24')).toBe(false);
    expect(eventTime(late, '2026-12-23')).toBe('23:30 →');
    expect(eventTime(late, '2026-12-24')).toBe('→ 00:30');
  });

  it('finds what is on now, then what is next', () => {
    const day = [
      event('2026-12-23', '09:00', '2026-12-23', '10:00'),
      event('2026-12-23', '14:00', '2026-12-23', '15:00'),
    ];
    expect(nowAndNext(day, '2026-12-23', '09:30')).toMatchObject({ kind: 'now' });
    expect(nowAndNext(day, '2026-12-23', '10:00')).toMatchObject({
      kind: 'next',
      event: { title: '14:00' },
    });
    expect(nowAndNext(day, '2026-12-23', '15:00')).toBeNull();
  });
});

it('describes durations and elapsed time', () => {
  expect([10, 60, 95].map(duration)).toEqual(['10 min', '1 h', '1 h 35 min']);
  const now = Date.parse('2026-12-23T12:00:00Z');
  expect(ago('2026-12-23T01:00:00Z', now)).toBe('less than a day ago');
  expect(ago('2026-12-01T12:00:00Z', now)).toBe('3 weeks ago');
});
