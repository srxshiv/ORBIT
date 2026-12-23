import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { OrbitMark } from '@/components/shell/orbit-mark';
import { getMe } from '@/lib/server/session';
import { OnboardingForm } from './onboarding-form';

export const metadata: Metadata = { title: 'Welcome' };

export default function OnboardingPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 pb-10">
          <OrbitMark className="size-6" />
          <span className="text-sm font-semibold tracking-[0.18em]">ORBIT</span>
        </div>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <Onboarding />
        </Suspense>
      </div>
    </div>
  );
}

async function Onboarding() {
  const me = await getMe();
  if (!me) redirect('/sign-in');
  if (me.user.timezone) redirect('/today');
  return <OnboardingForm name={me.user.name} />;
}
