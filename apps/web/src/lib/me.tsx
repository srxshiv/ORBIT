'use client';

import {
  type MeResponse,
  meResponseSchema,
  type UpdateProfileInput,
  type UpdateSettingsInput,
  userSettingsSchema,
} from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, use } from 'react';
import { api } from './api';
import { WORKSPACE } from './workspace';

const ME_KEY = ['me'] as const;
const InitialMe = createContext<MeResponse | null>(null);

/** Seeds the client with the user the server already loaded, so there is no loading flash. */
export function MeProvider({ initial, children }: { initial: MeResponse; children: ReactNode }) {
  return <InitialMe value={initial}>{children}</InitialMe>;
}

/** The signed-in user and their settings. Only usable inside the signed-in area. */
export function useMe(): MeResponse {
  const initial = use(InitialMe);
  if (!initial) throw new Error('useMe must be used inside the signed-in area');
  const query = useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => api('/me', { schema: meResponseSchema, signal }),
    initialData: initial,
    staleTime: 30_000,
  });
  return query.data;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) =>
      api('/me', { method: 'PATCH', body: input, schema: meResponseSchema }),
    onSuccess: (me) => {
      queryClient.setQueryData(ME_KEY, me);
      // "Today", event times and statistics all depend on the timezone.
      void queryClient.invalidateQueries({ queryKey: [WORKSPACE] });
    },
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSettingsInput) =>
      api('/me/settings', { method: 'PATCH', body: input, schema: userSettingsSchema }),
    onSuccess: (settings) => {
      queryClient.setQueryData<MeResponse>(ME_KEY, (current) =>
        current ? { ...current, settings } : current,
      );
    },
  });
}
