import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { ShellSkeleton } from '@/components/shell/shell-skeleton';
import { MeProvider } from '@/lib/me';
import { getMe } from '@/lib/server/session';

/**
 * Everything under (app) is the signed-in area.
 *
 * The session check reads a cookie, so it happens at request time behind a
 * Suspense boundary (Next.js Cache Components). This redirect is navigation,
 * not security: the API rejects unauthenticated requests on its own.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}

async function SignedIn({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!me) redirect('/sign-in');
  // "Today" cannot be computed without a timezone, so confirm it first.
  if (!me.user.timezone) redirect('/onboarding');

  return (
    <MeProvider initial={me}>
      <AppShell>{children}</AppShell>
    </MeProvider>
  );
}
