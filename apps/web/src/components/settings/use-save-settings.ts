'use client';

import type { UpdateSettingsInput } from '@orbit/contracts';
import { useCallback } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api';
import { useUpdateSettings } from '@/lib/me';

/** Saves a settings change immediately and reports a failure; success is silent. */
export function useSaveSettings() {
  const mutation = useUpdateSettings();
  const save = useCallback(
    (input: UpdateSettingsInput) => {
      mutation.mutate(input, {
        onError: (error) => {
          toast.error(error instanceof ApiError ? error.message : 'Could not save. Try again.');
        },
      });
    },
    [mutation],
  );
  return { save, saving: mutation.isPending };
}
