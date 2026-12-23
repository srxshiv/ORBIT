'use client';

import type { TodayResponse } from '@orbit/contracts';
import { CalendarDays, Target } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/patterns/empty-state';
import { PageHeader } from '@/components/patterns/page-header';
import { Section } from '@/components/patterns/section';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { EventDialog } from '@/components/workspace/event-dialog';
import { EventList } from '@/components/workspace/event-list';
import { progressText } from '@/components/workspace/progress';
import { TaskList, TaskRow } from '@/components/workspace/task-row';
import { ago, longDate, nowAndNext, plural } from '@/lib/dates';
import { formatTimezone } from '@/lib/timezones';
import { actions, useChange, useTodayQuery } from '@/lib/workspace';
import { Checklist } from './checklist';

const GREETING: Record<TodayResponse['partOfDay'], string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
  night: 'Good evening',
};

const MAX_GOALS = 4;

/** One sentence about the day, counted from real records. */
function summary({ events, plan, notOnPlan, date }: TodayResponse): string {
  const parts: string[] = [];
  if (events.length > 0) parts.push(plural(events.length, 'event'));
  const left = plan?.items.filter((item) => item.state === 'planned').length ?? 0;
  if (plan?.status === 'accepted') {
    const done = plan.items.filter((item) => item.state === 'completed').length;
    parts.push(left > 0 ? `${left} left to do` : done > 0 ? 'your list is done' : 'an open list');
  }
  const waiting = [...notOnPlan, ...(plan?.items.map((item) => item.task) ?? [])];
  const overdue = waiting.filter(
    (task) => task.dueOn !== null && task.dueOn < date && task.completedAt === null,
  ).length;
  if (overdue > 0) parts.push(`${overdue} overdue`);
  if (parts.length === 0) return 'Nothing is planned yet.';
  const text = parts.join(', ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

export function TodayView() {
  // The server decides what "today" is, from the user's saved timezone.
  const today = useTodayQuery();

  if (today.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading today">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
    );
  }
  if (!today.data) {
    return (
      <PageHeader
        title="Today"
        description="ORBIT could not load your day. Check your connection, then reload."
      />
    );
  }

  const { data } = today;
  const firstName = data.name.trim().split(/\s+/)[0] ?? data.name;
  const moment = nowAndNext(data.events, data.date, data.localTime);

  return (
    <>
      <PageHeader
        eyebrow={<time dateTime={data.date}>{longDate(data.date)}</time>}
        title={
          <span data-testid="greeting">
            {GREETING[data.partOfDay]}, {firstName}.
          </span>
        }
        description={summary(data)}
      />
      {moment ? (
        <p className="pb-8 text-sm" data-testid="now-next">
          <span className="font-medium text-brand">{moment.kind === 'now' ? 'Now' : 'Next'}</span>{' '}
          {moment.event.title}
          {moment.event.when.allDay ? null : (
            <span className="tabular text-muted-foreground">
              {moment.kind === 'now'
                ? ` until ${moment.event.when.endTime}`
                : ` at ${moment.event.when.startTime}`}
            </span>
          )}
        </p>
      ) : null}

      <Checklist plan={data.plan} date={data.date} />
      <NotOnPlan data={data} />
      <Schedule data={data} />
      <Goals data={data} />

      <p className="tabular border-t pt-6 font-mono text-xs text-muted-foreground">
        {data.localTime} · {formatTimezone(data.timezone)} ·{' '}
        <Link href="/settings" className="underline-offset-4 hover:underline">
          change timezone
        </Link>
      </p>
    </>
  );
}

/** What asks for attention today but is not on the list. Hidden when there is nothing. */
function NotOnPlan({ data }: { data: TodayResponse }) {
  const add = useChange(actions.addToPlan);
  // A proposal lists what it left out, with reasons; no need to say it twice.
  const shown = new Set(data.plan?.leftOut.map(({ task }) => task.id));
  const tasks =
    data.plan?.status === 'proposed'
      ? data.notOnPlan.filter((task) => !shown.has(task.id))
      : data.notOnPlan;
  if (tasks.length === 0) return null;
  const toToday = (taskId: string) => add.mutate({ date: data.date, item: { taskId } });

  return (
    <Section
      title={data.plan ? 'Not on your list' : 'Waiting for you'}
      description="Due, overdue or meant for today."
    >
      <TaskList>
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            today={data.date}
            menu={
              <DropdownMenuItem onClick={() => toToday(task.id)}>Add to today</DropdownMenuItem>
            }
          />
        ))}
      </TaskList>
    </Section>
  );
}

function Schedule({ data }: { data: TodayResponse }) {
  const [creating, setCreating] = useState(false);
  return (
    <Section
      title="Schedule"
      aside={
        <Button variant="ghost" size="sm" onClick={() => setCreating(true)}>
          Add event
        </Button>
      }
    >
      {data.events.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No events today">
          Nothing in ORBIT for today. No external calendar is connected.
        </EmptyState>
      ) : (
        <EventList events={data.events} date={data.date} />
      )}
      {creating ? <EventDialog date={data.date} onClose={() => setCreating(false)} /> : null}
    </Section>
  );
}

function Goals({ data }: { data: TodayResponse }) {
  return (
    <Section title="Goals">
      {data.goals.length === 0 ? (
        <EmptyState icon={Target} title="No active goals">
          <Link href="/goals" className="underline underline-offset-4 hover:text-foreground">
            Add a goal
          </Link>{' '}
          to connect your days to something longer.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {data.goals.slice(0, MAX_GOALS).map((goal) => (
            <li key={goal.id}>
              <Link
                href={`/goals/${goal.id}`}
                className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-md py-2.5 outline-none hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="text-sm">{goal.title}</span>
                <span className="text-xs text-muted-foreground">
                  {progressText(goal.progress)}
                  {goal.lastActivityAt ? ` · last activity ${ago(goal.lastActivityAt)}` : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
