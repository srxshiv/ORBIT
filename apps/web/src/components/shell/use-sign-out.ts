'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth-client';

/** Ends the session on the server, forgets cached data and returns to sign-in. */
export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  const signOut = useCallback(async () => {
    setPending(true);
    const { error } = await authClient.signOut();
    if (error) {
      setPending(false);
      toast.error('Could not sign out. Try again.');
      return;
    }
    queryClient.clear();
    router.replace('/sign-in');
  }, [queryClient, router]);

  return { signOut, pending };
}
