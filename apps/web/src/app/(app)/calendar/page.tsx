import { CalendarDays } from 'lucide-react';
import type { Metadata } from 'next';
import { ComingInPhase } from '@/components/coming-in-phase';

export const metadata: Metadata = { title: 'Calendar' };

export default function CalendarPage() {
  return (
    <ComingInPhase
      title="Calendar"
      icon={CalendarDays}
      phase="Phase 2"
      description="Your events and planned time, by day and week."
    >
      Events you create in ORBIT will appear here first. Connecting an external calendar comes
      later, after planning works on its own.
    </ComingInPhase>
  );
}
