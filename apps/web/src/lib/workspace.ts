'use client';

import {
  type ActivityList,
  activityListSchema,
  type AddPlanItemInput,
  calendarResponseSchema,
  type CreateEventInput,
  type CreateGoalInput,
  type CreateMilestoneInput,
  type CreateProjectInput,
  type CreateTaskInput,
  deletedSchema,
  eventSchema,
  goalListSchema,
  goalSchema,
  milestoneListSchema,
  milestoneSchema,
  planResponseSchema,
  projectListSchema,
  projectSchema,
  statsSummarySchema,
  type Task,
  taskListSchema,
  taskSchema,
  type TaskView,
  todayResponseSchema,
  type UpdateEventInput,
  type UpdateGoalInput,
  type UpdateMilestoneInput,
  type UpdateProjectInput,
  type UpdateTaskInput,
} from '@orbit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { z } from 'zod';
import { api, ApiError } from './api';

/**
 * Everything the workspace shows is cached under this key. One change can affect
 * many screens (finishing a task moves the plan, its project, its goal, the calendar
 * and the statistics), so a change marks all of it stale and what is on screen is
 * fetched again. At this size that is simpler and safer than listing dependencies.
 */
export const WORKSPACE = 'workspace';

function useRead<Schema extends z.ZodType>(key: unknown[], path: string, schema: Schema) {
  return useQuery({
    queryKey: [WORKSPACE, ...key],
    queryFn: ({ signal }) => api(path, { schema, signal }),
  });
}

export const useTodayQuery = () =>
  useQuery({
    queryKey: [WORKSPACE, 'today'],
    queryFn: ({ signal }) => api('/today', { schema: todayResponseSchema, signal }),
    // Notices midnight, and the next event, while the page stays open.
    refetchInterval: 60_000,
  });

/** The user's calendar date according to the server, once it is known. */
export const useTodayDate = () => useTodayQuery().data?.date ?? null;

export const useGoals = () => useRead(['goals'], '/goals', goalListSchema);
export const useGoal = (id: string) => useRead(['goals', id], `/goals/${id}`, goalSchema);
export const useGoalProjects = (id: string) =>
  useRead(['goals', id, 'projects'], `/goals/${id}/projects`, projectListSchema);
export const useProjects = () => useRead(['projects'], '/projects', projectListSchema);
export const useProject = (id: string) =>
  useRead(['projects', id], `/projects/${id}`, projectSchema);
export const useTasks = (view: TaskView, projectId?: string) =>
  useRead(
    ['tasks', view, projectId ?? null],
    `/tasks?view=${view}&limit=200${projectId ? `&projectId=${projectId}` : ''}`,
    taskListSchema,
  );
export const useCalendar = (from: string, to: string) =>
  useRead(['calendar', from, to], `/events?from=${from}&to=${to}`, calendarResponseSchema);
export const useStats = (from: string, to: string) =>
  useRead(['stats', from, to], `/stats/summary?from=${from}&to=${to}`, statsSummarySchema);
export const useActivity = () =>
  useRead<z.ZodType<ActivityList>>(['activity'], '/activity?limit=20', activityListSchema);

/** Milestones of a project; idle while no project is chosen. */
export const useMilestones = (projectId: string | null) =>
  useQuery({
    queryKey: [WORKSPACE, 'projects', projectId, 'milestones'],
    queryFn: ({ signal }) =>
      api(`/projects/${projectId}/milestones`, { schema: milestoneListSchema, signal }),
    enabled: projectId !== null,
  });

/** A readable message for any failure, including which field was wrong. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Try again.';
  return error.problem.errors?.[0]?.message ?? error.message;
}

/**
 * Runs a change, then refreshes the workspace. `isPending` stays true until the
 * refreshed data has arrived, so a control that shows the intended state while
 * pending never flickers back. Failures are always reported.
 */
export function useChange<Input, Output>(
  run: (input: Input) => Promise<Output>,
  options: { quiet?: boolean } = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onError: (error) => {
      if (!options.quiet) toast.error(errorMessage(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: [WORKSPACE] }),
  });
}

const send = <Schema extends z.ZodType>(
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  schema: Schema,
  body?: unknown,
) => api(path, { method, body, schema });

export const actions = {
  createGoal: (input: CreateGoalInput) => send('POST', '/goals', goalSchema, input),
  updateGoal: ({ id, ...input }: UpdateGoalInput & { id: string }) =>
    send('PATCH', `/goals/${id}`, goalSchema, input),
  createProject: (input: CreateProjectInput) => send('POST', '/projects', projectSchema, input),
  updateProject: ({ id, ...input }: UpdateProjectInput & { id: string }) =>
    send('PATCH', `/projects/${id}`, projectSchema, input),
  createMilestone: ({ projectId, ...input }: CreateMilestoneInput & { projectId: string }) =>
    send('POST', `/projects/${projectId}/milestones`, milestoneSchema, input),
  updateMilestone: ({ id, ...input }: UpdateMilestoneInput & { id: string }) =>
    send('PATCH', `/milestones/${id}`, milestoneSchema, input),
  setMilestoneDone: ({ id, done }: { id: string; done: boolean }) =>
    send('POST', `/milestones/${id}/${done ? 'complete' : 'reopen'}`, milestoneSchema),
  orderMilestones: ({ projectId, ids }: { projectId: string; ids: string[] }) =>
    send('PUT', `/projects/${projectId}/milestones/order`, milestoneListSchema, { ids }),
  createTask: (input: CreateTaskInput) => send('POST', '/tasks', taskSchema, input),
  updateTask: ({ id, ...input }: UpdateTaskInput & { id: string }) =>
    send('PATCH', `/tasks/${id}`, taskSchema, input),
  setTaskDone: ({ id, done }: { id: string; done: boolean }) =>
    send('POST', `/tasks/${id}/${done ? 'complete' : 'reopen'}`, taskSchema),
  deferTask: ({ id, to }: { id: string; to: string }) =>
    send('POST', `/tasks/${id}/defer`, taskSchema, { to }),
  createEvent: (input: CreateEventInput) => send('POST', '/events', eventSchema, input),
  updateEvent: ({ id, ...input }: UpdateEventInput & { id: string }) =>
    send('PATCH', `/events/${id}`, eventSchema, input),
  generatePlan: (date: string) => send('POST', `/plans/${date}/generate`, planResponseSchema),
  acceptPlan: (date: string) => send('POST', `/plans/${date}/accept`, planResponseSchema),
  addToPlan: ({ date, item }: { date: string; item: AddPlanItemInput }) =>
    send('POST', `/plans/${date}/items`, planResponseSchema, item),
  removeFromPlan: ({ date, itemId }: { date: string; itemId: string }) =>
    send('DELETE', `/plans/${date}/items/${itemId}`, planResponseSchema),
  orderPlan: ({ date, ids }: { date: string; ids: string[] }) =>
    send('PUT', `/plans/${date}/order`, planResponseSchema, { ids }),
};

type Deletable = 'goals' | 'projects' | 'milestones' | 'tasks' | 'events';

const RESTORED = {
  goals: goalSchema,
  projects: projectSchema,
  milestones: milestoneSchema,
  tasks: taskSchema,
  events: eventSchema,
} satisfies Record<Deletable, z.ZodType>;

/** Deletes at once and offers undo, instead of asking first: deletion is reversible. */
export function useDelete(kind: Deletable, onDeleted?: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: [WORKSPACE] });
  return useMutation({
    mutationFn: ({ id }: { id: string; title: string }) =>
      send('DELETE', `/${kind}/${id}`, deletedSchema),
    onSuccess: async (_, { id, title }) => {
      onDeleted?.();
      toast(`Deleted “${title}”`, {
        action: {
          label: 'Undo',
          onClick: () => {
            const restored = send('POST', `/${kind}/${id}/restore`, RESTORED[kind]);
            restored.then(refresh, (error: unknown) => toast.error(errorMessage(error)));
          },
        },
      });
      await refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export const isOpen = (task: Task) => task.status === 'todo' || task.status === 'in_progress';
