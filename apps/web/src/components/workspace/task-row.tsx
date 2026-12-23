'use client';

import { addDays, type Task } from '@orbit/contracts';
import { cn } from 'cn';
import { Check, Ellipsis } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { dayInSentence, duration, relativeDay } from '@/lib/dates';
import { actions, isOpen, useChange, useDelete } from '@/lib/workspace';
import { TaskDialog } from './task-dialog';

const PRIORITY = [null, 'Low priority', 'Medium priority', 'High priority'];

/**
 * One task, the same everywhere it appears. The checkbox shows the intended state
 * immediately and returns to the real one if the change fails.
 */
export function TaskRow({
  task,
  today,
  detail,
  hideProject,
  hideToday,
  leading,
  trailing,
  menu,
}: {
  task: Task;
  today: string;
  /** Replaces the dates, for example with the reason a task is on today's plan. */
  detail?: ReactNode;
  hideProject?: boolean;
  /** On a list that is about today, saying "Today" on every row is noise. */
  hideToday?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Extra menu items, shown first. */
  menu?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const setDone = useChange(actions.setTaskDone);
  const defer = useChange(actions.deferTask);
  const update = useChange(actions.updateTask);
  const remove = useDelete('tasks');
  const done = setDone.isPending ? setDone.variables.done : task.status === 'done';
  const open = isOpen(task);
  const busy = setDone.isPending || remove.isPending;

  function toggle() {
    const next = !done;
    setDone.mutate(
      { id: task.id, done: next },
      {
        onSuccess: () => {
          if (!next) return;
          toast(`Completed “${task.title}”`, {
            action: {
              label: 'Undo',
              onClick: () => setDone.mutate({ id: task.id, done: false }),
            },
          });
        },
      },
    );
  }

  /** Postpones a task that was meant for today or earlier; simply schedules any other. */
  function moveTo(date: string) {
    const planned = task.scheduledOn ?? task.dueOn;
    if (planned !== null && planned <= today) defer.mutate({ id: task.id, to: date });
    else update.mutate({ id: task.id, scheduledOn: date });
  }

  return (
    <li className={cn('group flex items-start gap-3 py-2.5', remove.isPending && 'opacity-40')}>
      {leading}
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={task.title}
        disabled={busy || task.status === 'cancelled'}
        onClick={toggle}
        className={cn(
          'mt-0.5 flex size-[1.125rem] shrink-0 items-center justify-center rounded border transition-colors outline-none',
          'focus-visible:ring-3 focus-visible:ring-ring/50',
          done ? 'border-brand bg-brand text-brand-foreground' : 'border-faint hover:border-brand',
        )}
      >
        {done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : null}
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-sm leading-snug break-words',
            (done || !open) && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </p>
        <p className="flex flex-wrap gap-x-2 pt-0.5 text-xs text-muted-foreground">
          {detail ?? <TaskDates task={task} today={today} hideToday={hideToday} />}
          {task.project && !hideProject ? (
            <Link href={`/projects/${task.project.id}`} className="hover:text-foreground">
              {task.project.title}
            </Link>
          ) : null}
          {task.estimateMinutes ? (
            <span className="tabular">{duration(task.estimateMinutes)}</span>
          ) : null}
          {task.priority > 1 ? (
            <span className={cn(task.priority === 3 && 'font-medium text-foreground')}>
              {PRIORITY[task.priority]}
            </span>
          ) : null}
        </p>
      </div>

      {trailing}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Actions for ${task.title}`}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:opacity-100 md:opacity-0 md:group-hover:opacity-100"
        >
          <Ellipsis className="size-4" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {menu}
          {open ? (
            <>
              <DropdownMenuItem onClick={() => moveTo(addDays(today, 1))}>
                Move to tomorrow
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => moveTo(addDays(today, 7))}>
                Move to next week
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuItem onClick={() => setEditing(true)}>Edit…</DropdownMenuItem>
          {open ? (
            <DropdownMenuItem onClick={() => update.mutate({ id: task.id, status: 'cancelled' })}>
              Cancel task
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => remove.mutate({ id: task.id, title: task.title })}
          >
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {editing ? <TaskDialog task={task} onClose={() => setEditing(false)} /> : null}
    </li>
  );
}

/** When it is planned, when it is due, and how often it has been put off. */
function TaskDates({ task, today, hideToday }: { task: Task; today: string; hideToday?: boolean }) {
  const showDay = task.scheduledOn && !(hideToday && task.scheduledOn === today);
  const overdue = isOpen(task) && task.dueOn !== null && task.dueOn < today;
  return (
    <>
      {isOpen(task) && showDay && task.scheduledOn ? (
        <span>{relativeDay(task.scheduledOn, today)}</span>
      ) : null}
      {task.dueOn ? (
        <span className={cn(overdue && 'font-medium text-destructive')}>
          {overdue ? 'Overdue, was due' : 'Due'} {dayInSentence(task.dueOn, today)}
        </span>
      ) : null}
      {task.deferralCount > 1 ? <span>Deferred {task.deferralCount} times</span> : null}
    </>
  );
}

export function TaskList({ children }: { children: ReactNode }) {
  return <ul className="divide-y">{children}</ul>;
}
