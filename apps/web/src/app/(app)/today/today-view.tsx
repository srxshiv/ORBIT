'use client';

import { type TodayResponse, todayResponseSchema } from '@orbit/contracts';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ListTodo, Target } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/patterns/empty-state';
import { PageHeader } from '@/components/patterns/page-header';
import { Section } from '@/components/patterns/section';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatTimezone } from '@/lib/timezones';

const GREETING: Record<TodayResponse['partOfDay'], string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
  night: 'Good evening',
};

/**
 * Formats a calendar date without shifting it. The server sends the user's local
 * date as YYYY-MM-DD; formatting it as UTC keeps that exact day whatever timezone
 * the browser happens to be in.
 */
function formatCalendarDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

export function TodayView() {
  // The server decides what "today" is, from the user's saved timezone.
  const today = useQuery({
    queryKey: ['today'],
    queryFn: ({ signal }) => api('/today', { schema: todayResponseSchema, signal }),
    refetchInterval: 60_000,
  });

  if (today.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
    );
  }

  if (today.isError) {
    return (
      <PageHeader
        title="Today"
        description="ORBIT could not load your day. Check that the API is running, then reload."
      />
    );
  }

  const { data } = today;
  const firstName = data.name.trim().split(/\s+/)[0] ?? data.name;

  return (
    <>
      <PageHeader
        eyebrow={<time dateTime={data.date}>{formatCalendarDate(data.date)}</time>}
        title={
          <span data-testid="greeting">
            {GREETING[data.partOfDay]}, {firstName}.
          </span>
        }
        description="Nothing is planned yet. ORBIT only shows what you have actually told it, and so far that is your name and your timezone."
      />

      <Section title="Today's checklist">
        <EmptyState icon={ListTodo} title="No tasks yet">
          Tasks, due dates and a daily checklist arrive in the next phase of ORBIT. When they do,
          the things that matter today will be listed here in priority order.
        </EmptyState>
      </Section>

      <Section title="Schedule">
        <EmptyState icon={CalendarDays} title="No events">
          Your calendar is empty and no external calendar is connected.
        </EmptyState>
      </Section>

      <Section title="Goals">
        <EmptyState icon={Target} title="No goals yet">
          Goals and their projects will appear here with honest progress: what was completed, not a
          guess at how life is going.
        </EmptyState>
      </Section>

      <p className="tabular border-t pt-6 font-mono text-xs text-muted-foreground">
        {data.localTime} · {formatTimezone(data.timezone)} ·{' '}
        <Link href="/settings" className="underline-offset-4 hover:underline">
          change timezone
        </Link>
      </p>
    </>
  );
}
