import { ChartColumn } from 'lucide-react';
import type { Metadata } from 'next';
import { ComingInPhase } from '@/components/coming-in-phase';

export const metadata: Metadata = { title: 'Insights' };

export default function InsightsPage() {
  return (
    <ComingInPhase
      title="Insights"
      icon={ChartColumn}
      phase="Phase 2"
      description="What you planned against what you did."
    >
      Charts appear here only when they answer a real question, and each one says exactly what it
      measures.
    </ComingInPhase>
  );
}
