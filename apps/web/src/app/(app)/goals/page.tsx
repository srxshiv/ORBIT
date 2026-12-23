import { Target } from 'lucide-react';
import type { Metadata } from 'next';
import { ComingInPhase } from '@/components/coming-in-phase';

export const metadata: Metadata = { title: 'Goals' };

export default function GoalsPage() {
  return (
    <ComingInPhase
      title="Goals"
      icon={Target}
      phase="Phase 2"
      description="What you are working towards, and the projects and milestones that get you there."
    >
      Goals with projects, milestones and tasks beneath them, and progress computed from what was
      actually completed.
    </ComingInPhase>
  );
}
