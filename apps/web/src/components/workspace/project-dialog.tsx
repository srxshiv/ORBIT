'use client';

import {
  createProjectSchema,
  type Project,
  PROJECT_STATUSES,
  type ProjectStatus,
} from '@orbit/contracts';
import { useState } from 'react';
import { Field, FormDialog } from '@/components/patterns/form-dialog';
import { NativeSelect } from '@/components/patterns/native-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { actions, errorMessage, useChange, useGoals } from '@/lib/workspace';

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planned: 'Planned',
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
};

/** Creates a project, optionally under a goal, or edits the one given. */
export function ProjectDialog({
  project,
  goalId,
  onClose,
  onCreated,
}: {
  project?: Project;
  goalId?: string;
  onClose: () => void;
  onCreated?: (project: Project) => void;
}) {
  const goals = useGoals();
  const create = useChange(actions.createProject, { quiet: true });
  const update = useChange(actions.updateProject, { quiet: true });
  const [title, setTitle] = useState(project?.title ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [goal, setGoal] = useState(project ? (project.goal?.id ?? '') : (goalId ?? ''));
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'active');
  const [targetDate, setTargetDate] = useState(project?.targetDate ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const failure = create.error ?? update.error;

  function save() {
    const parsed = createProjectSchema.safeParse({
      title,
      description: description || null,
      goalId: goal || null,
      status,
      targetDate: targetDate || null,
    });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setInvalid(null);
    if (project) update.mutate({ id: project.id, ...parsed.data }, { onSuccess: onClose });
    else {
      create.mutate(parsed.data, {
        onSuccess: (created) => {
          onClose();
          onCreated?.(created);
        },
      });
    }
  }

  return (
    <FormDialog
      title={project ? 'Edit project' : 'New project'}
      submitLabel={project ? 'Save' : 'Create project'}
      pending={create.isPending || update.isPending}
      error={invalid ?? (failure ? errorMessage(failure) : null)}
      onSubmit={save}
      onClose={onClose}
    >
      <Field label="Title">
        {(id) => <Input id={id} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <Field label="Description">
        {(id) => (
          <Textarea
            id={id}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Goal">
          {(id) => (
            <NativeSelect id={id} value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="">None</option>
              {goals.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Status">
          {(id) => (
            <NativeSelect
              id={id}
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              {PROJECT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {PROJECT_STATUS_LABEL[value]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Target date">
          {(id) => (
            <Input
              id={id}
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
