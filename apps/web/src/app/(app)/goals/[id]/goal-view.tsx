'use client';

import { FolderOpen } from 'lucide-react';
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
import { ProjectDialog } from '@/components/workspace/project-dialog';
import { ago, shortDate } from '@/lib/dates';
import { useDelete, useGoal, useGoalProjects, useTodayDate } from '@/lib/workspace';
import { ProjectRows } from '../goals-view';

export function GoalView({ id }: { id: string }) {
  const router = useRouter();
  const goal = useGoal(id);
  const projects = useGoalProjects(id);
  const today = useTodayDate() ?? undefined;
  const remove = useDelete('goals', () => router.push('/goals'));
  const [dialog, setDialog] = useState<'edit' | 'project' | null>(null);

  if (goal.isError) return <LoadError error={goal.error} what="goal" />;
  if (goal.isPending) return <ListSkeleton />;
  const { data } = goal;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/goals" className="hover:text-foreground">
            Goals / {AREA_LABEL[data.area]}
          </Link>
        }
        title={data.title}
        description={data.description}
        actions={
          <>
            <Button
              variant="ghost"
              disabled={remove.isPending}
              onClick={() => remove.mutate({ id, title: data.title })}
            >
              Delete
            </Button>
            <Button variant="outline" onClick={() => setDialog('edit')}>
              Edit
            </Button>
          </>
        }
      />
      <div className="space-y-2 pb-10">
        <ProgressBar progress={data.progress} />
        <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          <span data-testid="progress">{progressText(data.progress)}</span>
          {data.status !== 'active' ? <span>{GOAL_STATUS_LABEL[data.status]}</span> : null}
          {data.targetDate ? <span>By {shortDate(data.targetDate, today)}</span> : null}
          {data.lastActivityAt ? <span>Last activity {ago(data.lastActivityAt)}</span> : null}
        </p>
      </div>
      <Section
        title="Projects"
        aside={
          <Button variant="ghost" size="sm" onClick={() => setDialog('project')}>
            Add project
          </Button>
        }
      >
        {projects.isError ? (
          <LoadError error={projects.error} what="projects" />
        ) : projects.isPending ? (
          <ListSkeleton />
        ) : projects.data.items.length === 0 ? (
          <EmptyState icon={FolderOpen} title="No projects yet">
            A project is a piece of work with an end, such as building the site or taking the
            course.
          </EmptyState>
        ) : (
          <ProjectRows projects={projects.data.items} />
        )}
      </Section>
      {dialog === 'edit' ? <GoalDialog goal={data} onClose={() => setDialog(null)} /> : null}
      {dialog === 'project' ? (
        <ProjectDialog
          goalId={id}
          onClose={() => setDialog(null)}
          onCreated={(project) => router.push(`/projects/${project.id}`)}
        />
      ) : null}
    </>
  );
}
