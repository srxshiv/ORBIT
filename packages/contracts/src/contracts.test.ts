import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  signUpSchema,
  timeOfDaySchema,
  timezoneSchema,
  updateProfileSchema,
  updateSettingsSchema,
  userSettingsSchema,
} from './index.js';

describe('timezoneSchema', () => {
  it('accepts IANA names', () => {
    expect(timezoneSchema.safeParse('Asia/Kolkata').success).toBe(true);
    expect(timezoneSchema.safeParse('America/Argentina/Buenos_Aires').success).toBe(true);
    expect(timezoneSchema.safeParse('UTC').success).toBe(true);
  });

  it('rejects offsets, empty strings and made-up zones', () => {
    expect(timezoneSchema.safeParse('+05:30').success).toBe(false);
    expect(timezoneSchema.safeParse('').success).toBe(false);
    expect(timezoneSchema.safeParse('Mars/Olympus_Mons').success).toBe(false);
  });
});

describe('timeOfDaySchema', () => {
  it('accepts 24-hour HH:MM only', () => {
    expect(timeOfDaySchema.safeParse('00:00').success).toBe(true);
    expect(timeOfDaySchema.safeParse('23:59').success).toBe(true);
    expect(timeOfDaySchema.safeParse('24:00').success).toBe(false);
    expect(timeOfDaySchema.safeParse('9:00').success).toBe(false);
    expect(timeOfDaySchema.safeParse('09:60').success).toBe(false);
  });
});

describe('settings', () => {
  it('the defaults are valid settings', () => {
    expect(userSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });

  it('rejects a working interval that ends before it starts', () => {
    const result = updateSettingsSchema.safeParse({
      workingHours: { ...DEFAULT_SETTINGS.workingHours, mon: [{ start: '17:00', end: '09:00' }] },
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown keys, including an attempt to name a user', () => {
    expect(updateSettingsSchema.safeParse({ theme: 'dark', userId: 'someone-else' }).success).toBe(
      false,
    );
  });

  it('requires quiet hours to be set or cleared as a pair', () => {
    expect(updateSettingsSchema.safeParse({ quietHoursStart: '22:00' }).success).toBe(false);
    expect(
      updateSettingsSchema.safeParse({ quietHoursStart: '22:00', quietHoursEnd: null }).success,
    ).toBe(false);
    expect(
      updateSettingsSchema.safeParse({ quietHoursStart: null, quietHoursEnd: null }).success,
    ).toBe(true);
    expect(
      updateSettingsSchema.safeParse({ quietHoursStart: '22:00', quietHoursEnd: '06:30' }).success,
    ).toBe(true);
  });
});

describe('identity', () => {
  it('enforces the password minimum', () => {
    const base = { name: 'Ada', email: 'ada@example.com' };
    expect(signUpSchema.safeParse({ ...base, password: 'too-short' }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, password: 'long-enough-1' }).success).toBe(true);
  });

  it('profile updates cannot carry an id and must change something', () => {
    expect(updateProfileSchema.safeParse({ name: 'Ada', id: 'x' }).success).toBe(false);
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
    expect(updateProfileSchema.safeParse({ timezone: 'Europe/London' }).success).toBe(true);
  });
});
