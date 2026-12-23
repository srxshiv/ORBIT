import type { ReactNode } from 'react';

/** A keyboard hint, such as ⌘K. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="tabular rounded border bg-muted px-1.5 py-px font-mono text-[0.7rem] leading-4 text-muted-foreground">
      {children}
    </kbd>
  );
}
