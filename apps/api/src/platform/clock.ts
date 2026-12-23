import { Injectable } from '@nestjs/common';

/**
 * The source of "now". Code that needs the current time asks the clock instead of
 * calling `new Date()`, so tests can pin the instant and check behaviour across
 * midnight, timezones and daylight-saving changes.
 */
@Injectable()
export abstract class Clock {
  abstract now(): Date;
}

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}
