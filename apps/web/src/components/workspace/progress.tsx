import type { Progress } from '@orbit/contracts';
import { plural } from '@/lib/dates';

/** Says what was counted, instead of a bare percentage. */
export function progressText(progress: Progress): string {
  const parts = [];
  if (progress.milestonesTotal > 0) {
    parts.push(
      `${progress.milestonesCompleted} of ${plural(progress.milestonesTotal, 'milestone')}`,
    );
  }
  if (progress.tasksTotal > 0) {
    parts.push(`${progress.tasksCompleted} of ${plural(progress.tasksTotal, 'task')}`);
  }
  return parts.length > 0 ? `${parts.join(' · ')} done` : 'Nothing to count yet';
}

/** Follows milestones when there are any, because they mean more than a count of tasks. */
export function ProgressBar({ progress }: { progress: Progress }) {
  const [done, total] =
    progress.milestonesTotal > 0
      ? [progress.milestonesCompleted, progress.milestonesTotal]
      : [progress.tasksCompleted, progress.tasksTotal];
  if (total === 0) return null;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={progressText(progress)}
      className="h-1 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full rounded-full bg-brand transition-[width]"
        style={{ width: `${(done / total) * 100}%` }}
      />
    </div>
  );
}
