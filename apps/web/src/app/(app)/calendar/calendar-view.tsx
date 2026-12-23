'use client';

import { addDays, type CalendarResponse } from '@orbit/contracts';
import { cn } from 'cn';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { LoadError } from '@/components/patterns/load-error';
import { PageHeader } from '@/components/patterns/page-header';
import { Button } from '@/components/ui/button';
import { EventDialog } from '@/components/workspace/event-dialog';
import { EventList } from '@/components/workspace/event-list';
import { TaskList, TaskRow } from '@/components/workspace/task-row';
import { longDate, occursOn, shortDate, weekdayName, weekOf } from '@/lib/dates';
import { useMe } from '@/lib/me';
import { useCalendar, useTodayDate } from '@/lib/workspace';

type Mode = 'week' | 'day';

export function CalendarView() {
  const today = useTodayDate();
  return today ? <Agenda today={today} /> : <ListSkeleton />;
}

/** A week or a day as a list of days: events first, then open tasks for that day. */
function Agenda({ today }: { today: string }) {
  const { settings } = useMe();
  const [mode, setMode] = useState<Mode>('week');
  const [anchor, setAnchor] = useState(today);
  const [creating, setCreating] = useState<string | null>(null);

  const days = mode === 'week' ? weekOf(anchor, settings.weekStartsOn) : [anchor];
  const from = days[0] ?? anchor;
  const to = days.at(-1) ?? anchor;
  const calendar = useCalendar(from, to);
  const step = mode === 'week' ? 7 : 1;

  return (
    <>
      <PageHeader
        title="Calendar"
        eyebrow={
          mode === 'week' ? `${shortDate(from)} – ${shortDate(to, today)}` : longDate(anchor)
        }
        actions={
          <>
            <div role="group" aria-label="View" className="flex rounded-lg border p-0.5">
              {(['week', 'day'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => setMode(value)}
                  className={cn(
                    'h-7 rounded-md px-2.5 text-xs capitalize outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    mode === value ? 'bg-secondary font-medium' : 'text-muted-foreground',
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Previous ${mode}`}
              onClick={() => setAnchor(addDays(anchor, -step))}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Button variant="ghost" onClick={() => setAnchor(today)}>
              Today
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Next ${mode}`}
              onClick={() => setAnchor(addDays(anchor, step))}
            >
              <ChevronRight aria-hidden />
            </Button>
          </>
        }
      />
      {calendar.isError ? (
        <LoadError error={calendar.error} what="calendar" />
      ) : calendar.isPending ? (
        <ListSkeleton />
      ) : (
        days.map((date) => (
          <Day
            key={date}
            date={date}
            today={today}
            data={calendar.data}
            onAdd={() => setCreating(date)}
          />
        ))
      )}
      {creating ? <EventDialog date={creating} onClose={() => setCreating(null)} /> : null}
    </>
  );
}

function Day({
  date,
  today,
  data,
  onAdd,
}: {
  date: string;
  today: string;
  data: CalendarResponse;
  onAdd: () => void;
}) {
  const events = data.events.filter((event) => occursOn(event, date));
  const tasks = data.tasks.filter((task) => task.scheduledOn === date || task.dueOn === date);
  const isToday = date === today;

  return (
    <section
      aria-label={longDate(date)}
      className="grid gap-x-6 border-t py-4 first:border-t-0 sm:grid-cols-[7rem_1fr]"
    >
      <div className="flex items-center justify-between gap-2 pb-1 sm:items-start sm:pt-2">
        <h2 className={cn('text-sm', date < today && 'text-muted-foreground')}>
          <span className={cn('block font-medium', isToday && 'text-brand')}>
            {isToday ? 'Today' : weekdayName(date)}
          </span>
          <span className="tabular font-mono text-xs text-muted-foreground">{shortDate(date)}</span>
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Add event on ${longDate(date)}`}
          onClick={onAdd}
        >
          <Plus aria-hidden />
        </Button>
      </div>
      <div className="min-w-0">
        {events.length === 0 && tasks.length === 0 ? (
          <p className="py-2 text-sm text-faint">Nothing planned</p>
        ) : null}
        <EventList events={events} date={date} />
        {tasks.length > 0 ? (
          <div className={cn(events.length > 0 && 'border-t')}>
            <TaskList>
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  today={today}
                  detail={
                    <span>
                      {task.dueOn === date
                        ? task.scheduledOn === date
                          ? 'Planned and due'
                          : 'Due'
                        : 'Planned'}
                    </span>
                  }
                />
              ))}
            </TaskList>
          </div>
        ) : null}
      </div>
    </section>
  );
}
