import { calendarDateSchema } from '@orbit/contracts';
import { z } from 'zod';
import { ZodPipe } from './zod.pipe.js';

/** Validates an identifier in a path: `@Param('id', idPipe) id: string`. */
export const idPipe = new ZodPipe(z.uuid());

/** Validates a calendar date in a path. */
export const datePipe = new ZodPipe(calendarDateSchema);
