import { Skeleton } from '@/components/ui/skeleton';

/** Stands in for a list while it loads. */
export function ListSkeleton() {
  return (
    <div className="space-y-3 pt-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-5 w-2/3" />
    </div>
  );
}
