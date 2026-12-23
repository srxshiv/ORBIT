'use client';

import type { Goal, Project } from '@orbit/contracts';
import { Target } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { EmptyState } from '@/components/patterns/empty-state';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { LoadError } from '@/components/patterns/load-error';
import { PageHeader } from '@/components/patterns/page-header';
import { Section } from '@/components/patterns/section';
import { Button } from '@/components/ui/button';
import { AREA_LABEL, GOAL_STATUS_LABEL, GoalDialog } from '@/components/workspace/goal-dialog';
import { ProgressBar, progressText } from '@/components/workspace/progress';
import { PROJECT_STATUS_LABEL, ProjectDialog } from '@/components/workspace/project-dialog';
import { ago, shortDate } from '@/lib/dates';
import { useGoals, useProjects, useTodayDate } from '@/lib/workspace';

export function GoalsView() {
  const router = useRouter();
  const goals = useGoals();
  const projects = useProjects();
  const today = useTodayDate();
  const [creating, setCreating] = useState<'goal' | 'project' | null>(null);

  const active = goals.data?.items.filter((goal) => goal.status === 'active') ?? [];
  const other = goals.data?.items.filter((goal) => goal.status !== 'active') ?? [];
  const loose = projects.data?.items.filter((project) => project.goal === null) ?? [];

  return (
    <>
      <PageHeader
        title="Goals"
        actions={
          <>
            <Button variant="ghost" onClick={() => setCreating('project')}>
              New project
            </Button>
            <Button onClick={() => setCreating('goal')}>New goal</Button>
          </>
        }
      />
      {goals.isError ? (
        <LoadError error={goals.error} what="goals" />
      ) : goals.isPending ? (
        <ListSkeleton />
      ) : (
        <>
          {active.length === 0 ? (
            <EmptyState icon={Target} title="No active goals">
              A goal is something you want to be true. Projects, milestones and tasks beneath it say
              how you will get there.
            </EmptyState>
          ) : (
            <GoalRows goals={active} today={today} />
          )}
          {loose.length > 0 ? (
            <div className="pt-10">
              <Section title="Projects without a goal">
                <ProjectRows projects={loose} />
              </Section>
            </div>
          ) : null}
          {other.length > 0 ? (
            <div className="pt-10">
              <Section title="Not active">
                <GoalRows goals={other} today={today} />
              </Section>
            </div>
          ) : null}
        </>
      )}
      {creating === 'goal' ? (
        <GoalDialog
          onClose={() => setCreating(null)}
          onCreated={(goal) => router.push(`/goals/${goal.id}`)}
        />
      ) : null}
      {creating === 'project' ? (
        <ProjectDialog
          onClose={() => setCreating(null)}
          onCreated={(project) => router.push(`/projects/${project.id}`)}
        />
      ) : null}
    </>
  );
}

const ROW =
  'block space-y-2 rounded-md py-4 outline-none hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50';

function GoalRows({ goals, today }: { goals: Goal[]; today: string | null }) {
  return (
    <ul className="divide-y">
      {goals.map((goal) => (
        <li key={goal.id}>
          <Link href={`/goals/${goal.id}`} className={ROW}>
            <span className="flex items-baseline justify-between gap-4">
              <span className="font-display text-lg leading-snug">{goal.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {goal.status === 'active' ? AREA_LABEL[goal.area] : GOAL_STATUS_LABEL[goal.status]}
              </span>
            </span>
            <ProgressBar progress={goal.progress} />
            <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
              <span>{progressText(goal.progress)}</span>
              {goal.targetDate ? (
                <span>By {shortDate(goal.targetDate, today ?? undefined)}</span>
              ) : null}
              {goal.lastActivityAt ? <span>Last activity {ago(goal.lastActivityAt)}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ProjectRows({ projects }: { projects: Project[] }) {
  return (
    <ul className="divide-y">
      {projects.map((project) => (
        <li key={project.id}>
          <Link href={`/projects/${project.id}`} className={ROW}>
            <span className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium">{project.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {PROJECT_STATUS_LABEL[project.status]}
              </span>
            </span>
            <ProgressBar progress={project.progress} />
            <span className="block text-xs text-muted-foreground">
              {progressText(project.progress)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
