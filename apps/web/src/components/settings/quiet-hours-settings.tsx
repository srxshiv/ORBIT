'use client';

import { Section } from '@/components/patterns/section';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useMe } from '@/lib/me';
import { SettingRow } from './setting-row';
import { useSaveSettings } from './use-save-settings';

export function QuietHoursSettings() {
  const { settings } = useMe();
  const { save } = useSaveSettings();
  const enabled = settings.quietHoursStart !== null && settings.quietHoursEnd !== null;

  return (
    <Section
      title="Quiet hours"
      description="ORBIT will hold notifications during these hours. They take effect when notifications arrive."
    >
      <SettingRow label="Do not notify me" help="The range may run past midnight.">
        <div className="flex flex-wrap items-center gap-3">
          <Switch
            checked={enabled}
            onCheckedChange={(checked) =>
              save(
                checked
                  ? { quietHoursStart: '21:00', quietHoursEnd: '07:00' }
                  : { quietHoursStart: null, quietHoursEnd: null },
              )
            }
            aria-label="Quiet hours enabled"
          />
          {enabled ? (
            <div className="flex items-center gap-2">
              <Input
                type="time"
                aria-label="Quiet hours start"
                value={settings.quietHoursStart ?? ''}
                onChange={(event) =>
                  event.target.value &&
                  save({
                    quietHoursStart: event.target.value,
                    quietHoursEnd: settings.quietHoursEnd,
                  })
                }
                className="tabular w-[8.5rem]"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <Input
                type="time"
                aria-label="Quiet hours end"
                value={settings.quietHoursEnd ?? ''}
                onChange={(event) =>
                  event.target.value &&
                  save({
                    quietHoursStart: settings.quietHoursStart,
                    quietHoursEnd: event.target.value,
                  })
                }
                className="tabular w-[8.5rem]"
              />
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">Off</span>
          )}
        </div>
      </SettingRow>
    </Section>
  );
}
