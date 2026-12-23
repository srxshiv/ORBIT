import { Injectable } from '@nestjs/common';
import type { CalendarDate } from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import type { Tx } from '../../platform/database/database.module.js';

/** A change to a task that other modules may need to follow. */
export type TaskChange =
  | { kind: 'completed' | 'reopened' | 'closed'; taskId: string }
  | { kind: 'rescheduled'; taskId: string; scheduledOn: CalendarDate | null };

export interface TaskObserver {
  onTaskChanged(tx: Tx, ctx: RequestContext, change: TaskChange): Promise<void>;
}

/**
 * Lets a module react to task changes without the workspace knowing about it.
 *
 * Planning depends on the workspace, so the workspace cannot call planning
 * directly. Planning registers here instead. Observers run inside the same
 * transaction as the change: if one fails, the change does not happen either.
 */
@Injectable()
export class TaskObservers {
  private readonly observers: TaskObserver[] = [];

  register(observer: TaskObserver): void {
    this.observers.push(observer);
  }

  async notify(tx: Tx, ctx: RequestContext, change: TaskChange): Promise<void> {
    for (const observer of this.observers) await observer.onTaskChanged(tx, ctx, change);
  }
}
