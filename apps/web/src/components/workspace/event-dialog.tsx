'use client';

import { type CalendarEvent, createEventSchema } from '@orbit/contracts';
import { useState } from 'react';
import { Field, FormDialog } from '@/components/patterns/form-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { actions, errorMessage, useChange, useDelete } from '@/lib/workspace';

/**
 * Creates an event on a day, or edits the one given. Times are the user's own clock
 * times; the server turns them into instants using the timezone in their settings.
 */
export function EventDialog({
  event,
  date,
  onClose,
}: {
  event?: CalendarEvent;
  date: string;
  onClose: () => void;
}) {
  const create = useChange(actions.createEvent, { quiet: true });
  const update = useChange(actions.updateEvent, { quiet: true });
  const remove = useDelete('events', onClose);
  const when = event?.when;
  const [title, setTitle] = useState(event?.title ?? '');
  const [location, setLocation] = useState(event?.location ?? '');
  const [allDay, setAllDay] = useState(when?.allDay ?? false);
  const [startDate, setStartDate] = useState(when?.startDate ?? date);
  const [endDate, setEndDate] = useState(when?.endDate ?? date);
  const [startTime, setStartTime] = useState(when && !when.allDay ? when.startTime : '09:00');
  const [endTime, setEndTime] = useState(when && !when.allDay ? when.endTime : '10:00');
  const [invalid, setInvalid] = useState<string | null>(null);
  const failure = create.error ?? update.error;

  function changeStartDate(value: string) {
    setStartDate(value);
    // Keep a one-day event on one day.
    if (endDate === startDate || endDate < value) setEndDate(value);
  }

  function save() {
    const parsed = createEventSchema.safeParse({
      title,
      location: location || null,
      when: allDay
        ? { allDay, startDate, endDate }
        : { allDay, startDate, startTime, endDate, endTime },
    });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setInvalid(null);
    if (event) update.mutate({ id: event.id, ...parsed.data }, { onSuccess: onClose });
    else create.mutate(parsed.data, { onSuccess: onClose });
  }

  return (
    <FormDialog
      title={event ? 'Edit event' : 'New event'}
      submitLabel={event ? 'Save' : 'Create event'}
      pending={create.isPending || update.isPending || remove.isPending}
      error={invalid ?? (failure ? errorMessage(failure) : null)}
      onSubmit={save}
      onClose={onClose}
    >
      <Field label="Title">
        {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Location">
        {(id) => <Input id={id} value={location} onChange={(e) => setLocation(e.target.value)} />}
      </Field>
      <Field label="All day">
        {(id) => <Switch id={id} checked={allDay} onCheckedChange={setAllDay} />}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Starts on">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={startDate}
              onChange={(e) => changeStartDate(e.target.value)}
            />
          )}
        </Field>
        {allDay ? null : (
          <Field label="Start time">
            {(id) => (
              <Input
                id={id}
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            )}
          </Field>
        )}
        <Field label={allDay ? 'Last day' : 'Ends on'}>
          {(id) => (
            <Input
              id={id}
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          )}
        </Field>
        {allDay ? null : (
          <Field label="End time">
            {(id) => (
              <Input
                id={id}
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            )}
          </Field>
        )}
      </div>
      {event ? (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => remove.mutate({ id: event.id, title: event.title })}
        >
          Delete event
        </Button>
      ) : null}
    </FormDialog>
  );
}
