'use client';

import { timeOfDaySchema, WEEKDAYS, type Weekday, type WorkingHours } from '@orbit/contracts';
import { useState } from 'react';
import { NativeSelect } from '@/components/patterns/native-select';
import { Section } from '@/components/patterns/section';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useMe } from '@/lib/me';
import { SettingRow } from './setting-row';
import { useSaveSettings } from './use-save-settings';

const WEEKDAY_LABEL: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};
const WEEK_START_OPTIONS = [
  { value: 1, label: 'Monday' },
  { value: 0, label: 'Sunday' },
  { value: 6, label: 'Saturday' },
];
const DEFAULT_INTERVAL = { start: '09:00', end: '17:00' };

export function PlanningSettings() {
  const { settings } = useMe();
  const { save } = useSaveSettings();
  const [rowError, setRowError] = useState<Partial<Record<Weekday, string>>>({});

  function setDay(day: Weekday, interval: { start: string; end: string } | null) {
    if (interval && interval.start >= interval.end) {
      setRowError((errors) => ({ ...errors, [day]: 'Start must be earlier than end.' }));
      return;
    }
    setRowError((errors) => ({ ...errors, [day]: undefined }));
    const workingHours: WorkingHours = {
      ...settings.workingHours,
      [day]: interval ? [interval] : [],
    };
    save({ workingHours });
  }

  return (
    <Section
      title="Planning"
      description="ORBIT uses these to judge how much fits in a day. They take effect when daily planning arrives."
    >
      <div className="divide-y">
        <SettingRow label="Week starts on" htmlFor="week-start">
          <NativeSelect
            id="week-start"
            value={settings.weekStartsOn}
            onChange={(event) => save({ weekStartsOn: Number(event.target.value) })}
          >
            {WEEK_START_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </SettingRow>

        <div className="py-3">
          <p className="text-sm font-medium">Working hours</p>
          <p className="pt-0.5 pb-3 text-xs text-muted-foreground">
            The time you are available for planned work. Days switched off are days off.
          </p>
          <ul className="space-y-1.5">
            {WEEKDAYS.map((day) => {
              const interval = settings.workingHours[day][0] ?? null;
              return (
                <li key={day}>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={interval !== null}
                      onCheckedChange={(checked) => setDay(day, checked ? DEFAULT_INTERVAL : null)}
                      aria-label={`${WEEKDAY_LABEL[day]} is a working day`}
                    />
                    <span className="w-24 text-sm">{WEEKDAY_LABEL[day]}</span>
                    {interval ? (
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          aria-label={`${WEEKDAY_LABEL[day]} start`}
                          value={interval.start}
                          onChange={(event) =>
                            event.target.value &&
                            setDay(day, { ...interval, start: event.target.value })
                          }
                          className="tabular w-[8.5rem]"
                        />
                        <span className="text-xs text-muted-foreground">to</span>
                        <Input
                          type="time"
                          aria-label={`${WEEKDAY_LABEL[day]} end`}
                          value={interval.end}
                          onChange={(event) =>
                            event.target.value &&
                            setDay(day, { ...interval, end: event.target.value })
                          }
                          className="tabular w-[8.5rem]"
                        />
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">Day off</span>
                    )}
                  </div>
                  {rowError[day] ? (
                    <p className="pt-1 pl-12 text-xs text-destructive">{rowError[day]}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>

        <SettingRow
          label="Daily check-in"
          htmlFor="checkin-time"
          help="When ORBIT prepares your plan for the day, in your local time."
        >
          <div className="flex items-center gap-3">
            <Switch
              checked={settings.dailyCheckinTime !== null}
              onCheckedChange={(checked) => save({ dailyCheckinTime: checked ? '08:00' : null })}
              aria-label="Daily check-in enabled"
            />
            {settings.dailyCheckinTime !== null ? (
              <Input
                id="checkin-time"
                type="time"
                value={settings.dailyCheckinTime}
                onChange={(event) => {
                  const parsed = timeOfDaySchema.safeParse(event.target.value);
                  if (parsed.success) save({ dailyCheckinTime: parsed.data });
                }}
                className="tabular w-[8.5rem]"
              />
            ) : (
              <span className="text-sm text-muted-foreground">Off</span>
            )}
          </div>
        </SettingRow>

        <SettingRow
          label="Default task length"
          htmlFor="default-minutes"
          help="Assumed when a task has no estimate. ORBIT will say when it is assuming."
        >
          <NativeSelect
            id="default-minutes"
            value={settings.defaultTaskMinutes}
            onChange={(event) => save({ defaultTaskMinutes: Number(event.target.value) })}
          >
            {[15, 30, 45, 60, 90, 120].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </NativeSelect>
        </SettingRow>

        <SettingRow
          label="Unplanned time"
          htmlFor="slack"
          help="The share of your working hours ORBIT leaves free, so a plan survives a real day."
        >
          <NativeSelect
            id="slack"
            value={settings.planningSlackPercent}
            onChange={(event) => save({ planningSlackPercent: Number(event.target.value) })}
          >
            {[0, 10, 15, 20, 25, 30, 40, 50].map((percent) => (
              <option key={percent} value={percent}>
                {percent}%
              </option>
            ))}
          </NativeSelect>
        </SettingRow>
      </div>
    </Section>
  );
}
