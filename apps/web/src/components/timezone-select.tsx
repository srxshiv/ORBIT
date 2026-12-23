'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { NativeSelect } from '@/components/patterns/native-select';
import { formatTimezone, listTimezones } from '@/lib/timezones';

const subscribe = () => () => {};

/** A picker over every IANA timezone. The list comes from the browser, so it renders after hydration. */
export function TimezoneSelect({
  id,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  value: string;
  onChange: (zone: string) => void;
  disabled?: boolean;
}) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const zones = useMemo(() => {
    const all = hydrated ? listTimezones() : [];
    return value && !all.includes(value) ? [value, ...all] : all;
  }, [hydrated, value]);

  return (
    <NativeSelect
      id={id}
      value={value}
      disabled={disabled || !hydrated}
      onChange={(event) => onChange(event.target.value)}
      className="h-9"
    >
      {!value ? <option value="">Choose a timezone…</option> : null}
      {zones.map((zone) => (
        <option key={zone} value={zone}>
          {formatTimezone(zone)}
        </option>
      ))}
    </NativeSelect>
  );
}
