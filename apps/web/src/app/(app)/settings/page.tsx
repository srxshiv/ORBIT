import type { Metadata } from 'next';
import { PageHeader } from '@/components/patterns/page-header';
import { AppearanceSettings } from '@/components/settings/appearance-settings';
import { PlanningSettings } from '@/components/settings/planning-settings';
import { ProfileSettings } from '@/components/settings/profile-settings';
import { QuietHoursSettings } from '@/components/settings/quiet-hours-settings';
import { SessionSettings } from '@/components/settings/session-settings';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="How ORBIT addresses you and plans around you. Changes are saved as you make them."
      />
      <ProfileSettings />
      <AppearanceSettings />
      <PlanningSettings />
      <QuietHoursSettings />
      <SessionSettings />
    </>
  );
}
