'use client';

import { displayNameSchema } from '@orbit/contracts';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { Section } from '@/components/patterns/section';
import { TimezoneSelect } from '@/components/timezone-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/lib/api';
import { useMe, useUpdateProfile } from '@/lib/me';
import { SettingRow } from './setting-row';

export function ProfileSettings() {
  const { user } = useMe();
  const update = useUpdateProfile();
  const [name, setName] = useState(user.name);
  const [nameError, setNameError] = useState<string | null>(null);

  function saveName(event: FormEvent) {
    event.preventDefault();
    const parsed = displayNameSchema.safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? 'Enter your name');
      return;
    }
    setNameError(null);
    if (parsed.data === user.name) return;
    update.mutate(
      { name: parsed.data },
      {
        onSuccess: () => toast.success('Name updated'),
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : 'Could not save. Try again.'),
      },
    );
  }

  function saveTimezone(timezone: string) {
    if (!timezone || timezone === user.timezone) return;
    update.mutate(
      { timezone },
      {
        onSuccess: () => toast.success('Timezone updated'),
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : 'Could not save. Try again.'),
      },
    );
  }

  return (
    <Section title="Profile">
      <div className="divide-y">
        <SettingRow label="Name" htmlFor="profile-name" help="How ORBIT greets you.">
          <form onSubmit={saveName} className="flex gap-2">
            <Input
              id="profile-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={nameError ? true : undefined}
              autoComplete="name"
            />
            <Button
              type="submit"
              variant="outline"
              disabled={update.isPending || name.trim() === user.name}
            >
              Save
            </Button>
          </form>
          {nameError ? <p className="pt-1 text-xs text-destructive">{nameError}</p> : null}
        </SettingRow>

        <SettingRow label="Email" help="Used to sign in. Changing it is not available yet.">
          <p className="truncate py-1.5 text-sm text-muted-foreground">{user.email}</p>
        </SettingRow>

        <SettingRow
          label="Timezone"
          htmlFor="profile-timezone"
          help="ORBIT works out “today”, deadlines and your check-in time from this."
        >
          <TimezoneSelect
            id="profile-timezone"
            value={user.timezone ?? ''}
            onChange={saveTimezone}
            disabled={update.isPending}
          />
        </SettingRow>
      </div>
    </Section>
  );
}
