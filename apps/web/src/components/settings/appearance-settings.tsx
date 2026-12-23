'use client';

import type { Theme } from '@orbit/contracts';
import { cn } from 'cn';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Section } from '@/components/patterns/section';
import { useMe } from '@/lib/me';
import { SettingRow } from './setting-row';
import { useSaveSettings } from './use-save-settings';

const THEMES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

export function AppearanceSettings() {
  const { settings } = useMe();
  const { setTheme } = useTheme();
  const { save } = useSaveSettings();

  function choose(theme: Theme) {
    setTheme(theme);
    save({ theme });
  }

  return (
    <Section title="Appearance">
      <SettingRow label="Theme" help="System follows your device.">
        <div
          role="radiogroup"
          aria-label="Theme"
          className="grid grid-cols-3 gap-1 rounded-lg border p-1"
        >
          {THEMES.map(({ value, label, icon: Icon }) => {
            const selected = settings.theme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(value)}
                className={cn(
                  'flex h-7 items-center justify-center gap-1.5 rounded-md text-xs transition-colors outline-none',
                  'focus-visible:ring-3 focus-visible:ring-ring/50',
                  selected
                    ? 'bg-secondary font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>
      </SettingRow>
    </Section>
  );
}
