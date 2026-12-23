import { ListTodo } from 'lucide-react';
import type { Metadata } from 'next';
import { ComingInPhase } from '@/components/coming-in-phase';

export const metadata: Metadata = { title: 'Tasks' };

export default function TasksPage() {
  return (
    <ComingInPhase
      title="Tasks"
      icon={ListTodo}
      phase="Phase 2"
      description="Everything you intend to do, from a quick capture to the next step of a project."
    >
      An inbox for quick capture, due dates and scheduled days, and a record of what was deferred
      and how often.
    </ComingInPhase>
  );
}
