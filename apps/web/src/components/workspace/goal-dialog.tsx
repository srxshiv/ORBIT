'use client';

import {
  createGoalSchema,
  type Goal,
  GOAL_AREAS,
  GOAL_STATUSES,
  type GoalArea,
  type GoalStatus,
} from '@orbit/contracts';
import { useState } from 'react';
import { Field, FormDialog } from '@/components/patterns/form-dialog';
import { NativeSelect } from '@/components/patterns/native-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { actions, errorMessage, useChange } from '@/lib/workspace';

export const AREA_LABEL: Record<GoalArea, string> = {
  career: 'Career',
  business: 'Business',
  learning: 'Learning',
  health: 'Health',
  finance: 'Finance',
  personal: 'Personal',
  other: 'Other',
};
export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  achieved: 'Achieved',
  abandoned: 'Let go',
};

/** Creates a goal, or edits the one given. */
export function GoalDialog({
  goal,
  onClose,
  onCreated,
}: {
  goal?: Goal;
  onClose: () => void;
  onCreated?: (goal: Goal) => void;
}) {
  const create = useChange(actions.createGoal, { quiet: true });
  const update = useChange(actions.updateGoal, { quiet: true });
  const [title, setTitle] = useState(goal?.title ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [area, setArea] = useState<GoalArea>(goal?.area ?? 'personal');
  const [status, setStatus] = useState<GoalStatus>(goal?.status ?? 'active');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const failure = create.error ?? update.error;

  function save() {
    const parsed = createGoalSchema.safeParse({
      title,
      description: description || null,
      area,
      targetDate: targetDate || null,
    });
    if (!parsed.success) {
      setInvalid(parsed.error.issues[0]?.message ?? 'Check the form');
      return;
    }
    setInvalid(null);
    if (goal) update.mutate({ id: goal.id, ...parsed.data, status }, { onSuccess: onClose });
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
      title={goal ? 'Edit goal' : 'New goal'}
      submitLabel={goal ? 'Save' : 'Create goal'}
      pending={create.isPending || update.isPending}
      error={invalid ?? (failure ? errorMessage(failure) : null)}
      onSubmit={save}
      onClose={onClose}
    >
      <Field label="Title">
        {(id) => (
          <Input
            id={id}
            value={title}
            placeholder="What do you want to be true?"
            onChange={(e) => setTitle(e.target.value)}
          />
        )}
      </Field>
      <Field label="Why it matters">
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
        <Field label="Area">
          {(id) => (
            <NativeSelect
              id={id}
              value={area}
              onChange={(e) => setArea(e.target.value as GoalArea)}
            >
              {GOAL_AREAS.map((value) => (
                <option key={value} value={value}>
                  {AREA_LABEL[value]}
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
        {goal ? (
          <Field label="Status">
            {(id) => (
              <NativeSelect
                id={id}
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
              >
                {GOAL_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {GOAL_STATUS_LABEL[value]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
        ) : null}
      </div>
    </FormDialog>
  );
}
