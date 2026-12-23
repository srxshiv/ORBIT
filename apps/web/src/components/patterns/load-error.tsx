import { CloudOff } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { EmptyState } from './empty-state';

/** Shown when a screen's data could not be loaded. */
export function LoadError({ error, what }: { error: Error; what: string }) {
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <EmptyState icon={CloudOff} title={missing ? `This ${what} does not exist` : 'Could not load'}>
      {missing ? 'It may have been deleted.' : `ORBIT could not load your ${what}. Try reloading.`}
    </EmptyState>
  );
}
