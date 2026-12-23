import type { ReactNode } from 'react';

/** One labelled setting: label and help text on the left, the control on the right. */
export function SettingRow({
  label,
  htmlFor,
  help,
  children,
}: {
  label: string;
  htmlFor?: string;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
      <div className="min-w-0 sm:max-w-xs">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {help ? (
          <p className="pt-0.5 text-xs leading-relaxed text-muted-foreground">{help}</p>
        ) : null}
      </div>
      <div className="w-full shrink-0 sm:w-64">{children}</div>
    </div>
  );
}
