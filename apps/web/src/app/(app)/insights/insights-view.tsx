'use client';

import { type ActivityEntry, addDays, type StatsSummary } from '@orbit/contracts';
import { ChartColumn } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/patterns/empty-state';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { LoadError } from '@/components/patterns/load-error';
import { NativeSelect } from '@/components/patterns/native-select';
import { PageHeader } from '@/components/patterns/page-header';
import { Section } from '@/components/patterns/section';
import { ago, longDate, shortDate } from '@/lib/dates';
import { useActivity, useStats, useTodayDate } from '@/lib/workspace';
import { PlannedChart } from './planned-chart';

export function InsightsView() {
  const today = useTodayDate();
  return today ? <Insights today={today} /> : <ListSkeleton />;
}

function Insights({ today }: { today: string }) {
  const [days, setDays] = useState(14);
  const from = addDays(today, 1 - days);
  const stats = useStats(from, today);
  const activity = useActivity();

  return (
    <>
      <PageHeader
        title="Insights"
        description="Counts of what you recorded in ORBIT. They do not measure how life is going."
        actions={
          <NativeSelect
            aria-label="Period"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            className="w-36"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
          </NativeSelect>
        }
      />
      {stats.isError ? (
        <LoadError error={stats.error} what="insights" />
      ) : stats.isPending ? (
        <ListSkeleton />
      ) : (
        <Stats stats={stats.data} />
      )}
      <Section title="Recent activity">
        {activity.data?.items.length ? (
          <ul className="divide-y">
            {activity.data.items.map((entry) => (
              <li key={entry.id} className="flex items-baseline justify-between gap-4 py-2">
                <span className="min-w-0 text-sm">
                  <span className="text-muted-foreground">{describe(entry)}</span> {entry.title}
                </span>
                <time
                  dateTime={entry.occurredAt}
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {ago(entry.occurredAt)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing has happened yet.</p>
        )}
      </Section>
    </>
  );
}

function Stats({ stats }: { stats: StatsSummary }) {
  const planned = stats.days.reduce((sum, day) => sum + day.planned, 0);
  const completed = stats.days.reduce((sum, day) => sum + day.completed, 0);
  return (
    <>
      <Section
        title="Did I do what I planned?"
        description={
          planned > 0
            ? `You finished ${completed} of ${planned} items on the day you planned them. Items you took off a list are not counted.`
            : undefined
        }
      >
        {planned > 0 ? (
          <PlannedChart stats={stats} />
        ) : (
          <EmptyState icon={ChartColumn} title="No accepted plans in this period">
            Accept a plan or write a list on the Today screen, and this will compare it with what
            you finished.
          </EmptyState>
        )}
      </Section>

      <dl className="grid grid-cols-2 border-t py-8">
        <Figure label="Tasks finished" value={stats.tasksCompleted} />
        <Figure label="Times a task was put off" value={stats.deferrals} />
      </dl>

      <Section title="Milestones reached">
        {stats.milestonesCompleted.length === 0 ? (
          <p className="text-sm text-muted-foreground">None in this period.</p>
        ) : (
          <ul className="divide-y">
            {stats.milestonesCompleted.map((milestone) => (
              <li key={milestone.id} className="flex items-baseline justify-between gap-4 py-2">
                <span className="text-sm">
                  {milestone.title}
                  <span className="text-muted-foreground"> · {milestone.project}</span>
                </span>
                <time
                  dateTime={milestone.date}
                  title={longDate(milestone.date)}
                  className="tabular shrink-0 font-mono text-xs text-muted-foreground"
                >
                  {shortDate(milestone.date, stats.to)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="pt-1 text-3xl font-medium">{value}</dd>
    </div>
  );
}

/** `task.carried_over` → "Task carried over". Every type reads correctly this way. */
function describe({ type }: ActivityEntry): string {
  const text = type.replace(/[._]/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
