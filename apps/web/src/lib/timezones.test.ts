import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { formatTimezone, listTimezones } from './timezones';

describe('timezones', () => {
  it('formats IANA names for reading', () => {
    expect(formatTimezone('America/Argentina/Buenos_Aires')).toBe(
      'America / Argentina / Buenos Aires',
    );
    expect(formatTimezone('UTC')).toBe('UTC');
  });

  it('always offers UTC', () => {
    expect(listTimezones()).toContain('UTC');
  });
});

describe('ApiError', () => {
  it('exposes the status, code and per-field messages of a problem response', () => {
    const error = new ApiError({
      type: 'https://orbit.app/problems/validation-failed',
      title: 'Validation failed',
      status: 422,
      code: 'validation_failed',
      detail: 'One or more fields are invalid.',
      errors: [{ path: 'timezone', message: 'Expected an IANA timezone name' }],
    });
    expect(error.status).toBe(422);
    expect(error.code).toBe('validation_failed');
    expect(error.message).toBe('One or more fields are invalid.');
    expect(error.fieldError('timezone')).toBe('Expected an IANA timezone name');
    expect(error.fieldError('name')).toBeUndefined();
  });
});
