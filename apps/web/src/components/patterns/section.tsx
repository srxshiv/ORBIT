import type { ReactNode } from 'react';

/**
 * A titled group of content. Sections are separated by space and a fine rule,
 * not by boxed cards (docs/11-UI-AND-DESIGN-SYSTEM.md §1).
 */
export function Section({
  title,
  description,
  children,
  aside,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="border-t py-8 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-4 pb-4">
        <div>
          <h2 className="text-sm font-medium">{title}</h2>
          {description ? (
            <p className="max-w-prose pt-1 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
