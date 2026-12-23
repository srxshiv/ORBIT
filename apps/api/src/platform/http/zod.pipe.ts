import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { ProblemException } from './problem.js';

/**
 * Validates untrusted input against a schema from @orbit/contracts and returns
 * the parsed, typed value. Use at every edge where data enters:
 *
 *   @Body(new ZodPipe(updateProfileSchema)) input: UpdateProfileInput
 *
 * A failure becomes a 422 problem listing each invalid field.
 */
export class ZodPipe<Schema extends z.ZodType> implements PipeTransform<unknown, z.output<Schema>> {
  constructor(private readonly schema: Schema) {}

  transform(value: unknown): z.output<Schema> {
    const result = this.schema.safeParse(value ?? {});
    if (result.success) return result.data;

    throw new ProblemException({
      status: 422,
      code: 'validation_failed',
      detail: 'One or more fields are invalid.',
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
}
