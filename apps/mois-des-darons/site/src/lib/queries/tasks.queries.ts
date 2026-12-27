/** @Feature tasks */

import type { TaskLimit, Vote } from '@domain/competition.types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { closeMissingTask } from '../navigation.store';
import { isTaskGone, removeTask, selectRefreshDelay, writeTask } from './task-cache.core';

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
      closeMissingTask(answer.tasks.map(({ id }) => id));
      return answer;
    },
    refetchInterval: (query) => selectRefreshDelay(query.state.data?.tasks ?? [], now),
  });
}

function useSettleTask() {
  const queryClient = useQueryClient();
  return {
    onSuccess: (task: Task) => {
      queryClient.setQueryData<TasksAnswer>(tasksKeys.all, (known) => writeTask(known, task));
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: tasksKeys.all });
    },
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useProposeTask(onProposed: () => void) {
  const settleTask = useSettleTask();
  return useMutation({
    mutationFn: async (body: TaskProposalBody) => {
      const response = await proposalRoute({ json: body });
      await refuseUnlessAccepted(response);
      return (await response.json()).task;
    },
    onSuccess: (task) => {
      settleTask.onSuccess(task);
      onProposed();
    },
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
    onSuccess: (task) => {
      settleTask.onSuccess(task);
      onCast();
    },
    onError: settleTask.onError,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useChangeTaskLimit(taskId: string) {
  const settleTask = useSettleTask();
  return useMutation({
    mutationFn: async (limit: TaskLimit) => {
      const response = await limitRoute({ param: { id: taskId }, json: { limit } });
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
      try {
        await refuseUnlessAccepted(response);
      } catch (error) {
        const isAlreadyDeleted = isTaskGone(error);
        if (!isAlreadyDeleted) throw error;
      }
    },
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: tasksKeys.all });
      queryClient.setQueryData<TasksAnswer>(tasksKeys.all, (known) => removeTask(known, taskId));
    },
    onError,
  });
}
