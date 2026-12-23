import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Shown where there is nothing yet. An empty state says plainly what is missing
 * and what happens next; it never fills the space with invented content.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 rounded-lg border border-dashed px-5 py-5">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        {children ? (
          <div className="max-w-prose pt-1 text-sm leading-relaxed text-muted-foreground">
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}
