import { localMoment, partOfDay } from './time.js';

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
