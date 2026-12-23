'use client';

import { createTaskSchema, type Task } from '@orbit/contracts';
import { useState } from 'react';
import { Field, FormDialog } from '@/components/patterns/form-dialog';
import { NativeSelect } from '@/components/patterns/native-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { actions, errorMessage, useChange, useMilestones, useProjects } from '@/lib/workspace';

const PRIORITIES = ['None', 'Low', 'Medium', 'High'];

/** Edits every field of a task. */
export function TaskDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const projects = useProjects();
  const update = useChange(actions.updateTask, { quiet: true });
  const [form, setForm] = useState({
    title: task.title,
    notes: task.notes ?? '',
    projectId: task.project?.id ?? '',
    milestoneId: task.milestoneId ?? '',
    priority: String(task.priority),
    dueOn: task.dueOn ?? '',
    scheduledOn: task.scheduledOn ?? '',
    estimateMinutes: task.estimateMinutes?.toString() ?? '',
  });
  const [invalid, setInvalid] = useState<string | null>(null);
  const milestones = useMilestones(form.projectId || null);
  const set = (change: Partial<typeof form>) => setForm((current) => ({ ...current, ...change }));

  function save() {
    const parsed = createTaskSchema.safeParse({
      title: form.title,
      notes: form.notes || null,
      projectId: form.projectId || null,
      milestoneId: form.milestoneId || null,
      priority: Number(form.priority),
      dueOn: form.dueOn || null,
      scheduledOn: form.scheduledOn || null,
      estimateMinutes: form.estimateMinutes ? Number(form.estimateMinutes) : null,
    });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setInvalid(null);
    update.mutate({ id: task.id, ...parsed.data }, { onSuccess: onClose });
  }

  return (
    <FormDialog
      title="Edit task"
      pending={update.isPending}
      error={invalid ?? (update.error ? errorMessage(update.error) : null)}
      onSubmit={save}
      onClose={onClose}
    >
      <Field label="Title">
        {(id) => (
          <Input id={id} value={form.title} onChange={(e) => set({ title: e.target.value })} />
        )}
      </Field>
      <Field label="Notes">
        {(id) => (
          <Textarea
            id={id}
            rows={3}
            value={form.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Project">
          {(id) => (
            <NativeSelect
              id={id}
              value={form.projectId}
              onChange={(e) => set({ projectId: e.target.value, milestoneId: '' })}
            >
              <option value="">None (inbox)</option>
              {projects.data?.items.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Milestone">
          {(id) => (
            <NativeSelect
              id={id}
              value={form.milestoneId}
              disabled={!form.projectId}
              onChange={(e) => set({ milestoneId: e.target.value })}
            >
              <option value="">None</option>
              {milestones.data?.items.map((milestone) => (
                <option key={milestone.id} value={milestone.id}>
                  {milestone.title}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Do on" hint="The day you intend to do it">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={form.scheduledOn}
              onChange={(e) => set({ scheduledOn: e.target.value })}
            />
          )}
        </Field>
        <Field label="Due" hint="The deadline">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={form.dueOn}
              onChange={(e) => set({ dueOn: e.target.value })}
            />
          )}
        </Field>
        <Field label="Priority">
          {(id) => (
            <NativeSelect
              id={id}
              value={form.priority}
              onChange={(e) => set({ priority: e.target.value })}
            >
              {PRIORITIES.map((name, value) => (
                <option key={name} value={value}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Estimate (minutes)">
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="numeric"
              min={5}
              max={1440}
              step={5}
              placeholder="Unknown"
              value={form.estimateMinutes}
              onChange={(e) => set({ estimateMinutes: e.target.value })}
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
