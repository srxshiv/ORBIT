import type { Progress } from '@orbit/contracts';
import { ProblemException } from '../../platform/http/problem.js';

/**
 * The same answer whether a record does not exist or belongs to someone else,
 * so an identifier never reveals another user's data.
 */
export function notFound(what: string): ProblemException {
  return new ProblemException({
    status: 404,
    code: 'not_found',
    detail: `That ${what} does not exist.`,
  });
}

export const NO_PROGRESS: Progress = {
  milestonesTotal: 0,
  milestonesCompleted: 0,
  tasksTotal: 0,
  tasksCompleted: 0,
};

export function addProgress(a: Progress, b: Progress): Progress {
  return {
    milestonesTotal: a.milestonesTotal + b.milestonesTotal,
    milestonesCompleted: a.milestonesCompleted + b.milestonesCompleted,
    tasksTotal: a.tasksTotal + b.tasksTotal,
    tasksCompleted: a.tasksCompleted + b.tasksCompleted,
  };
}

/** The names of the fields an update carries, for the activity history. */
export function changedFields(input: object): string[] {
  return Object.keys(input).sort();
}
