import type { LucideIcon } from 'lucide-react';
import { EmptyState } from '@/components/patterns/empty-state';
import { PageHeader } from '@/components/patterns/page-header';

/** A destination that exists in the navigation but whose content is not built yet. */
export function ComingInPhase({
  title,
  description,
  icon,
  phase,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  phase: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState icon={icon} title={`Arrives in ${phase}`}>
        {children}
      </EmptyState>
    </>
  );
}
