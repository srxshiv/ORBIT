import { cn } from 'cn';
import type { ComponentProps } from 'react';

/**
 * A styled native <select>. Used for long lists such as timezones, where the
 * platform control is faster, fully accessible and works well on phones.
 */
export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none',
        'transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
        'disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30',
        className,
      )}
      {...props}
    />
  );
}
