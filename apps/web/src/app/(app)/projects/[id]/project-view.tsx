'use client';

import type { Milestone, Task } from '@orbit/contracts';
import { cn } from 'cn';
import { Check, Ellipsis } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Field, FormDialog } from '@/components/patterns/form-dialog';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { LoadError } from '@/components/patterns/load-error';
import { PageHeader } from '@/components/patterns/page-header';
import { QuickAdd } from '@/components/patterns/quick-add';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ProgressBar, progressText } from '@/components/workspace/progress';
import { PROJECT_STATUS_LABEL, ProjectDialog } from '@/components/workspace/project-dialog';
import { TaskList, TaskRow } from '@/components/workspace/task-row';
import { shortDate } from '@/lib/dates';
import {
  actions,
  errorMessage,
  useChange,
  useDelete,
  useMilestones,
  useProject,
  useTasks,
  useTodayDate,
} from '@/lib/workspace';

export function ProjectView({ id }: { id: string }) {
  const router = useRouter();
  const project = useProject(id);
  const milestones = useMilestones(id);
  const open = useTasks('open', id);
  const done = useTasks('done', id);
  const today = useTodayDate();
  const createTask = useChange(actions.createTask);
  const createMilestone = useChange(actions.createMilestone);
  const order = useChange(actions.orderMilestones);
  const remove = useDelete('projects', () => router.push('/goals'));
  const [editing, setEditing] = useState(false);

  const error = project.error ?? milestones.error ?? open.error ?? done.error;
  if (error) return <LoadError error={error} what="project" />;
  if (!project.data || !milestones.data || !open.data || !done.data || !today) {
    return <ListSkeleton />;
  }
  const { data } = project;
  const steps = milestones.data.items;
  const tasks = [...open.data.items, ...done.data.items];
  const inMilestone = (milestoneId: string | null) =>
    tasks.filter((task) => task.milestoneId === milestoneId);
  const add = (milestoneId: string | null) => (title: string) =>
    createTask.mutateAsync({ title, priority: 0, projectId: id, milestoneId });

  function move(index: number, by: -1 | 1) {
    const ids = steps.map((milestone) => milestone.id);
    const [moved] = ids.splice(index, 1);
    if (moved) ids.splice(index + by, 0, moved);
    order.mutate({ projectId: id, ids });
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <Link
            href={data.goal ? `/goals/${data.goal.id}` : '/goals'}
            className="hover:text-foreground"
          >
            {data.goal ? data.goal.title : 'Goals'}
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
            <Button variant="outline" onClick={() => setEditing(true)}>
              Edit
            </Button>
          </>
        }
      />
      <div className="space-y-2 pb-8">
        <ProgressBar progress={data.progress} />
        <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          <span data-testid="progress">{progressText(data.progress)}</span>
          {data.status !== 'active' ? <span>{PROJECT_STATUS_LABEL[data.status]}</span> : null}
          {data.targetDate ? <span>By {shortDate(data.targetDate, today)}</span> : null}
        </p>
      </div>

      {steps.map((milestone, index) => (
        <MilestoneSection
          key={milestone.id}
          milestone={milestone}
          tasks={inMilestone(milestone.id)}
          today={today}
          onAdd={add(milestone.id)}
          onUp={index > 0 ? () => move(index, -1) : undefined}
          onDown={index < steps.length - 1 ? () => move(index, 1) : undefined}
        />
      ))}

      <div className="border-t py-2">
        <QuickAdd
          label="Add a milestone"
          onAdd={(title) => createMilestone.mutateAsync({ projectId: id, title })}
        />
      </div>

      <section className="border-t py-6">
        <h2 className="pb-2 text-sm font-medium">
          {steps.length > 0 ? 'Tasks without a milestone' : 'Tasks'}
        </h2>
        <TaskList>
          {inMilestone(null).map((task) => (
            <TaskRow key={task.id} task={task} today={today} hideProject />
          ))}
        </TaskList>
        <QuickAdd label="Add a task" onAdd={add(null)} />
      </section>
      {editing ? <ProjectDialog project={data} onClose={() => setEditing(false)} /> : null}
    </>
  );
}

function MilestoneSection({
  milestone,
  tasks,
  today,
  onAdd,
  onUp,
  onDown,
}: {
  milestone: Milestone;
  tasks: Task[];
  today: string;
  onAdd: (title: string) => Promise<unknown>;
  onUp?: () => void;
  onDown?: () => void;
}) {
  const setDone = useChange(actions.setMilestoneDone);
  const remove = useDelete('milestones');
  const [editing, setEditing] = useState(false);
  const reached = setDone.isPending ? setDone.variables.done : milestone.completedAt !== null;
  const late = !reached && milestone.dueOn !== null && milestone.dueOn < today;

  return (
    <section className="border-t py-6" aria-label={milestone.title}>
      <div className="flex items-center gap-3 pb-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={reached}
          aria-label={`Milestone reached: ${milestone.title}`}
          disabled={setDone.isPending}
          onClick={() => setDone.mutate({ id: milestone.id, done: !reached })}
          className={cn(
            'flex size-[1.125rem] shrink-0 rotate-45 items-center justify-center rounded-[3px] border outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            reached
              ? 'border-brand bg-brand text-brand-foreground'
              : 'border-faint hover:border-brand',
          )}
        >
          {reached ? <Check className="size-3 -rotate-45" strokeWidth={3} aria-hidden /> : null}
        </button>
        <h2
          className={cn('min-w-0 flex-1 text-sm font-medium', reached && 'text-muted-foreground')}
        >
          {milestone.title}
        </h2>
        <span className="tabular shrink-0 text-xs text-muted-foreground">
          {milestone.dueOn ? (
            <span className={cn(late && 'font-medium text-destructive')}>
              {late ? 'Was due' : 'Due'} {shortDate(milestone.dueOn, today)}
            </span>
          ) : null}
          {milestone.tasksTotal > 0
            ? `${milestone.dueOn ? ' · ' : ''}${milestone.tasksCompleted}/${milestone.tasksTotal}`
            : null}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Actions for ${milestone.title}`}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Ellipsis className="size-4" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => setEditing(true)}>Edit…</DropdownMenuItem>
            {onUp ? <DropdownMenuItem onClick={onUp}>Move up</DropdownMenuItem> : null}
            {onDown ? <DropdownMenuItem onClick={onDown}>Move down</DropdownMenuItem> : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => remove.mutate({ id: milestone.id, title: milestone.title })}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <TaskList>
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} today={today} hideProject />
        ))}
      </TaskList>
      <QuickAdd label={`Add a task to ${milestone.title}`} onAdd={onAdd} />
      {editing ? <MilestoneDialog milestone={milestone} onClose={() => setEditing(false)} /> : null}
    </section>
  );
}

function MilestoneDialog({ milestone, onClose }: { milestone: Milestone; onClose: () => void }) {
  const update = useChange(actions.updateMilestone, { quiet: true });
  const [title, setTitle] = useState(milestone.title);
  const [dueOn, setDueOn] = useState(milestone.dueOn ?? '');
  return (
    <FormDialog
      title="Edit milestone"
      pending={update.isPending}
      error={update.error ? errorMessage(update.error) : null}
      onSubmit={() =>
        update.mutate({ id: milestone.id, title, dueOn: dueOn || null }, { onSuccess: onClose })
      }
      onClose={onClose}
    >
      <Field label="Title">
        {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Due">
        {(id) => (
          <Input id={id} type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
        )}
      </Field>
    </FormDialog>
  );
}
