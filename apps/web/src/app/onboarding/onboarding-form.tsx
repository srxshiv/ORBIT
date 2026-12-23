'use client';

import { meResponseSchema } from '@orbit/contracts';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState, useSyncExternalStore } from 'react';
import { TimezoneSelect } from '@/components/timezone-select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';
import { currentTimeIn, detectTimezone } from '@/lib/timezones';

/**
 * Confirms the user's timezone. ORBIT detects it from the browser and asks; it
 * never assumes, because every "today" is computed from this value.
 */
const subscribe = () => () => {};

export function OnboardingForm({ name }: { name: string }) {
  const router = useRouter();
  // Browser-only information: null on the server, the real value after hydration.
  const detected = useSyncExternalStore(subscribe, detectTimezone, () => null);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const timezone = chosen ?? detected ?? '';
  const clock = hydrated && timezone ? currentTimeIn(timezone) : '';
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!timezone) {
      setError('Choose your timezone to continue.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api('/me', { method: 'PATCH', body: { timezone }, schema: meResponseSchema });
      router.replace('/today');
      router.refresh();
    } catch (caught) {
      setPending(false);
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.');
    }
  }

  const firstName = name.trim().split(/\s+/)[0] ?? name;

  return (
    <form onSubmit={onSubmit}>
      <h1 className="font-display text-3xl leading-tight font-medium tracking-tight">
        Welcome, {firstName}.
      </h1>
      <p className="pt-3 text-sm leading-relaxed text-muted-foreground">
        One thing before you start. ORBIT plans around your day, so it needs to know when your day
        is.{' '}
        {detected
          ? 'Your browser reports the timezone below. Confirm it, or choose another.'
          : 'Your browser did not report a timezone, so choose yours below.'}
      </p>

      <div className="space-y-1.5 pt-8">
        <Label htmlFor="timezone">Your timezone</Label>
        <TimezoneSelect id="timezone" value={timezone} onChange={setChosen} disabled={pending} />
        <p className="tabular min-h-5 text-xs text-muted-foreground" aria-live="polite">
          {clock ? `It is currently ${clock} there.` : ''}
        </p>
      </div>

      {error ? (
        <p role="alert" className="pt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="mt-6 w-full" disabled={pending || !timezone}>
        {pending ? 'Saving…' : 'Confirm and continue'}
      </Button>
      <p className="pt-4 text-xs text-muted-foreground">You can change this later in Settings.</p>
    </form>
  );
}
