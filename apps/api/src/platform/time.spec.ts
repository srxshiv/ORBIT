import { localMoment, localToInstant, partOfDay } from './time.js';

describe('localMoment', () => {
  it('gives different calendar dates for the same instant in different timezones', () => {
    const instant = new Date('2026-12-31T20:00:00Z');
    expect(localMoment(instant, 'Asia/Kolkata')).toMatchObject({
      date: '2027-01-01',
      weekday: 'fri',
      time: '01:30',
    });
    expect(localMoment(instant, 'America/Los_Angeles')).toMatchObject({
      date: '2026-12-31',
      weekday: 'thu',
      time: '12:00',
    });
    expect(localMoment(instant, 'UTC')).toMatchObject({
      date: '2026-12-31',
      time: '20:00',
      hour: 20,
    });
  });

  it('reports midnight as 00:00, not 24:00', () => {
    expect(localMoment(new Date('2026-03-10T00:00:00Z'), 'UTC')).toMatchObject({
      time: '00:00',
      hour: 0,
    });
  });

  it('follows daylight-saving changes (London, last Sunday of March 2026)', () => {
    // 00:30 UTC is 00:30 GMT; an hour later clocks have jumped from 01:00 to 02:00.
    expect(localMoment(new Date('2026-03-29T00:30:00Z'), 'Europe/London').time).toBe('00:30');
    expect(localMoment(new Date('2026-03-29T01:30:00Z'), 'Europe/London').time).toBe('02:30');
  });

  it('handles the far side of the date line', () => {
    const instant = new Date('2026-07-01T11:30:00Z');
    expect(localMoment(instant, 'Pacific/Kiritimati').date).toBe('2026-07-02');
    expect(localMoment(instant, 'Pacific/Pago_Pago').date).toBe('2026-07-01');
  });
});

describe('partOfDay', () => {
  it('maps hours to parts of the day', () => {
    expect([4, 5, 11, 12, 16, 17, 21, 22, 0].map(partOfDay)).toEqual([
      'night',
      'morning',
      'morning',
      'afternoon',
      'afternoon',
      'evening',
      'evening',
      'night',
      'night',
    ]);
  });
});

describe('localToInstant', () => {
  const at = (date: string, time: string, zone: string) =>
    localToInstant(date, time, zone).toISOString();

  it('converts wall-clock time using the offset in force on that day', () => {
    expect(at('2026-12-23', '09:00', 'Asia/Kolkata')).toBe('2026-12-23T03:30:00.000Z');
    expect(at('2026-01-15', '09:00', 'Europe/London')).toBe('2026-01-15T09:00:00.000Z');
    expect(at('2026-07-15', '09:00', 'Europe/London')).toBe('2026-07-15T08:00:00.000Z');
    expect(at('2026-07-02', '00:00', 'Pacific/Kiritimati')).toBe('2026-07-01T10:00:00.000Z');
  });

  it('moves a time that does not exist later by the gap', () => {
    // London, 29 March 2026: 01:00 jumps to 02:00.
    expect(at('2026-03-29', '01:30', 'Europe/London')).toBe('2026-03-29T01:30:00.000Z');
    expect(at('2026-03-29', '00:59', 'Europe/London')).toBe('2026-03-29T00:59:00.000Z');
    expect(at('2026-03-29', '02:00', 'Europe/London')).toBe('2026-03-29T01:00:00.000Z');
  });

  it('takes the first of two occurrences when clocks go back', () => {
    // New York, 1 November 2026: 02:00 returns to 01:00, so 01:30 happens twice.
    expect(at('2026-11-01', '01:30', 'America/New_York')).toBe('2026-11-01T05:30:00.000Z');
    expect(at('2026-11-01', '03:00', 'America/New_York')).toBe('2026-11-01T08:00:00.000Z');
  });

  it('is the inverse of localMoment for ordinary times', () => {
    for (const zone of ['UTC', 'Asia/Kathmandu', 'America/St_Johns', 'Australia/Lord_Howe']) {
      const local = localMoment(localToInstant('2026-06-10', '14:45', zone), zone);
      expect([local.date, local.time]).toEqual(['2026-06-10', '14:45']);
    }
  });
});
