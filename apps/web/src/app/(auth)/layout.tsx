import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { OrbitMark } from '@/components/shell/orbit-mark';
import { getMe } from '@/lib/server/session';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-2 pb-10">
          <OrbitMark className="size-6" />
          <span className="text-sm font-semibold tracking-[0.18em]">ORBIT</span>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Someone already signed in has no use for the sign-in screens. */
async function RedirectIfSignedIn() {
  const me = await getMe();
  if (me) redirect(me.user.timezone ? '/today' : '/onboarding');
  return null;
}
