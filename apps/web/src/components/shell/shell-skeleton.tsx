import { Skeleton } from '@/components/ui/skeleton';

/** Shown while the server checks the session. Mirrors the shell so nothing jumps. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Loading ORBIT">
      <div className="hidden h-dvh w-56 shrink-0 flex-col gap-2 border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-5 w-20" />
        <div className="space-y-2 pt-6">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-5 pt-8 sm:px-8 md:pt-14">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
    </div>
  );
}
