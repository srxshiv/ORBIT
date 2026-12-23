'use client';

import type { Task, TaskView } from '@orbit/contracts';
import { cn } from 'cn';
import { ListTodo } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/patterns/empty-state';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { LoadError } from '@/components/patterns/load-error';
import { PageHeader } from '@/components/patterns/page-header';
import { QuickAdd } from '@/components/patterns/quick-add';
import { TaskList, TaskRow } from '@/components/workspace/task-row';
import { relativeDay } from '@/lib/dates';
import { actions, useChange, useTasks, useTodayDate } from '@/lib/workspace';

const VIEWS: { value: TaskView; label: string; empty: string }[] = [
  {
    value: 'inbox',
    label: 'Inbox',
    empty: 'Tasks you capture land here until you give them a project.',
  },
  { value: 'upcoming', label: 'Upcoming', empty: 'Tasks with a day or a deadline appear here.' },
  { value: 'open', label: 'All open', empty: 'Everything still to do, in every project.' },
  { value: 'done', label: 'Done', empty: 'What you finish is kept here.' },
];

export function TasksView() {
  const [view, setView] = useState<TaskView>('inbox');
  const today = useTodayDate();
  const tasks = useTasks(view);
  const create = useChange(actions.createTask);
  const current = VIEWS.find(({ value }) => value === view);

  return (
    <>
      <PageHeader title="Tasks" />
      <div role="tablist" aria-label="Task lists" className="flex gap-5 border-b">
        {VIEWS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`tab-${value}`}
            aria-selected={view === value}
            aria-controls="task-list"
            onClick={() => setView(value)}
            className={cn(
              '-mb-px border-b-2 pb-2.5 text-sm transition-colors outline-none focus-visible:text-brand',
              view === value
                ? 'border-brand font-medium'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div id="task-list" role="tabpanel" aria-labelledby={`tab-${view}`} className="pt-2">
        {view === 'inbox' || view === 'open' ? (
          <QuickAdd
            label="Add a task to your inbox"
            onAdd={(title) => create.mutateAsync({ title, priority: 0 })}
          />
        ) : null}
        {create.isPending ? (
          // Shown while the server confirms; replaced by the real row, or removed on failure.
          <p className="py-2.5 pl-[1.875rem] text-sm text-muted-foreground">
            {create.variables.title}
          </p>
        ) : null}

        {tasks.isError ? (
          <LoadError error={tasks.error} what="tasks" />
        ) : tasks.isPending || !today ? (
          <ListSkeleton />
        ) : tasks.data.items.length === 0 ? (
          create.isPending ? null : (
            <div className="pt-4">
              <EmptyState icon={ListTodo} title="Nothing here">
                {current?.empty}
              </EmptyState>
            </div>
          )
        ) : view === 'upcoming' ? (
          <Upcoming tasks={tasks.data.items} today={today} />
        ) : (
          <TaskList>
            {tasks.data.items.map((task) => (
              <TaskRow key={task.id} task={task} today={today} />
            ))}
          </TaskList>
        )}
        {tasks.data?.nextCursor ? (
          <p className="border-t pt-4 text-xs text-muted-foreground">
            Showing the first {tasks.data.items.length}.
          </p>
        ) : null}
      </div>
    </>
  );
}

/** Grouped by the day each task is planned for, or else due. */
function Upcoming({ tasks, today }: { tasks: Task[]; today: string }) {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    const day = task.scheduledOn ?? task.dueOn ?? today;
    const key = day < today ? 'Earlier' : relativeDay(day, today);
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  const dayOf = (group: Task[]) => group[0]?.scheduledOn ?? group[0]?.dueOn ?? '';
  const ordered = [...groups].sort(([, a], [, b]) => dayOf(a).localeCompare(dayOf(b)));
  return ordered.map(([name, group]) => (
    <section key={name} className="pt-5">
      <h2 className="pb-1 text-xs font-medium text-muted-foreground">{name}</h2>
      <TaskList>
        {group.map((task) => (
          <TaskRow key={task.id} task={task} today={today} />
        ))}
      </TaskList>
    </section>
  ));
}
