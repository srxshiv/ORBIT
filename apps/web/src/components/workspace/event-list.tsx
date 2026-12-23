'use client';

import type { CalendarEvent } from '@orbit/contracts';
import { useState } from 'react';
import { eventTime } from '@/lib/dates';
import { EventDialog } from './event-dialog';

/** The events of one day, in order. Selecting one opens it. */
export function EventList({ events, date }: { events: CalendarEvent[]; date: string }) {
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  return (
    <>
      <ul className="divide-y">
        {events.map((event) => (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => setEditing(event)}
              className="flex w-full items-baseline gap-4 rounded-md py-2.5 text-left outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="tabular w-28 shrink-0 font-mono text-xs text-muted-foreground">
                {eventTime(event, date)}
              </span>
              <span className="min-w-0 text-sm break-words">
                {event.title}
                {event.location ? (
                  <span className="text-muted-foreground"> · {event.location}</span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {editing ? (
        <EventDialog event={editing} date={date} onClose={() => setEditing(null)} />
      ) : null}
    </>
  );
}
