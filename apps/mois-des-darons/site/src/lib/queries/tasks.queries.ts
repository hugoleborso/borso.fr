/** @Feature tasks */

import type { TaskLimit, Vote } from '@domain/competition.types';
import {
  type MutationState,
  type QueryClient,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { closeMissing } from '../navigation.store';
import { removeTask, selectRefreshDelay, writeTask } from './task-cache.core';

const tasksRoute = api.api.tasks.$get;
const proposalRoute = api.api.tasks.$post;
const deletionRoute = api.api.tasks[':id'].$delete;
const voteRoute = api.api.tasks[':id'].vote.$put;
const limitRoute = api.api.tasks[':id'].limit.$patch;

type TasksAnswer = InferResponseType<typeof tasksRoute>;
type TaskProposalBody = InferRequestType<typeof proposalRoute>['json'];
export type Task = TasksAnswer['tasks'][number];

export const tasksKeys = {
  all: ['tasks'] as const,
};

// @FollowsBlueprint query-module
export function useTasks(now: Date | null = null) {
  return useQuery({
    queryKey: tasksKeys.all,
    queryFn: async ({ signal }) => {
      const response = await tasksRoute();
      await refuseUnlessAccepted(response);
      const answer = await response.json();
      signal.throwIfAborted();
      closeMissing(
        'tasks',
        answer.tasks.map(({ id }) => id),
      );
      return answer;
    },
    refetchInterval: (query) => selectRefreshDelay(query.state.data?.tasks ?? [], now),
  });
}

async function writeOverReadsUnderWay(
  queryClient: QueryClient,
  write: (known: TasksAnswer | undefined) => TasksAnswer | undefined,
): Promise<void> {
  const isReading = queryClient.isFetching({ queryKey: tasksKeys.all }) > 0;
  await queryClient.cancelQueries({ queryKey: tasksKeys.all });
  queryClient.setQueryData<TasksAnswer>(tasksKeys.all, write);
  if (isReading) void queryClient.invalidateQueries({ queryKey: tasksKeys.all });
}

function useSettleTask() {
  const queryClient = useQueryClient();
  return {
    onSuccess: async (task: Task) => {
      await writeOverReadsUnderWay(queryClient, (known) => writeTask(known, task));
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: tasksKeys.all });
    },
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useProposeTask() {
  const settleTask = useSettleTask();
  return useMutation({
    mutationFn: async (body: TaskProposalBody) => {
      const response = await proposalRoute({ json: body });
      await refuseUnlessAccepted(response);
      return (await response.json()).task;
    },
    onSuccess: settleTask.onSuccess,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCastVote(taskId: string, onCast: () => void) {
  const settleTask = useSettleTask();
  return useMutation({
    mutationFn: async (vote: Vote) => {
      const response = await voteRoute({ param: { id: taskId }, json: vote });
      await refuseUnlessAccepted(response);
      return (await response.json()).task;
    },
    onSuccess: async (task) => {
      await settleTask.onSuccess(task);
      onCast();
    },
    onError: settleTask.onError,
  });
}

interface TaskLimitPick {
  readonly limit: TaskLimit;
  readonly seenLimit: TaskLimit;
}

const REFUSED_PICK_KEPT_MILLISECONDS = 10_000;

const limitPickKey = (taskId: string) => ['task-limit', taskId] as const;

export function useLatestLimitPick(taskId: string) {
  return useMutationState<MutationState<Task, Error, TaskLimitPick>>({
    filters: { mutationKey: limitPickKey(taskId) },
  }).at(-1);
}

// @FollowsBlueprint query-pessimistic-mutation
export function useChangeTaskLimit(taskId: string) {
  const settleTask = useSettleTask();
  return useMutation({
    mutationKey: limitPickKey(taskId),
    gcTime: REFUSED_PICK_KEPT_MILLISECONDS,
    mutationFn: async ({ limit, seenLimit }: TaskLimitPick) => {
      const response = await limitRoute({
        param: { id: taskId },
        json: { limit, seen: { limit: seenLimit } },
      });
      await refuseUnlessAccepted(response);
      return (await response.json()).task;
    },
    ...settleTask,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeleteTask(taskId: string) {
  const queryClient = useQueryClient();
  const { onError } = useSettleTask();
  return useMutation({
    mutationFn: async () => {
      const response = await deletionRoute({ param: { id: taskId } });
      await refuseUnlessAccepted(response, 'task-not-found');
    },
    onSuccess: async () => {
      await writeOverReadsUnderWay(queryClient, (known) => removeTask(known, taskId));
    },
    onError,
  });
}
