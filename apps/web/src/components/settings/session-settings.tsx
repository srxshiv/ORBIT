'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Section } from '@/components/patterns/section';
import { useSignOut } from '@/components/shell/use-sign-out';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { authClient } from '@/lib/auth-client';

/** A short, human description of a browser from its user-agent string. */
function describeDevice(userAgent: string | null | undefined): string {
  if (!userAgent) return 'Unknown device';
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\//.test(userAgent)
      ? 'Firefox'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'Browser';
  const system = /iPhone|iPad/.test(userAgent)
    ? 'iOS'
    : /Android/.test(userAgent)
      ? 'Android'
      : /Mac OS X/.test(userAgent)
        ? 'macOS'
        : /Windows/.test(userAgent)
          ? 'Windows'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : '';
  return system ? `${browser} on ${system}` : browser;
}

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function SessionSettings() {
  const queryClient = useQueryClient();
  const { signOut, pending: signingOut } = useSignOut();
  const current = authClient.useSession();

  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: async () => {
      const { data, error } = await authClient.listSessions();
      if (error) throw new Error(error.message ?? 'Could not load sessions');
      return data ?? [];
    },
  });

  const revokeOthers = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.revokeOtherSessions();
      if (error) throw new Error(error.message ?? 'Could not sign out other sessions');
    },
    onSuccess: () => {
      toast.success('Signed out everywhere else');
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (error) => toast.error(error.message),
  });

  const currentId = current.data?.session.id;
  const others = (sessions.data ?? []).filter((session) => session.id !== currentId);

  return (
    <Section
      title="Sessions"
      description="Where you are signed in. Signing out ends the session on the server immediately."
    >
      {sessions.isPending ? (
        <Skeleton className="h-10 w-full" />
      ) : sessions.isError ? (
        <p className="text-sm text-muted-foreground">Could not load your sessions.</p>
      ) : (
        <ul className="divide-y">
          {sessions.data.map((session) => (
            <li key={session.id} className="flex items-center justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm">
                  {describeDevice(session.userAgent)}
                  {session.id === currentId ? (
                    <span className="ml-2 rounded bg-brand-subtle px-1.5 py-0.5 text-[0.7rem] font-medium text-brand">
                      This device
                    </span>
                  ) : null}
                </p>
                <p className="tabular text-xs text-muted-foreground">
                  Signed in {DATE.format(new Date(session.createdAt))}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2 pt-4">
        <Button variant="outline" onClick={() => void signOut()} disabled={signingOut}>
          Sign out
        </Button>
        <Button
          variant="ghost"
          onClick={() => revokeOthers.mutate()}
          disabled={revokeOthers.isPending || others.length === 0}
        >
          Sign out everywhere else
        </Button>
      </div>
    </Section>
  );
}
