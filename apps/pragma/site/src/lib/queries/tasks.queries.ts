/** @Feature tasks */

import { sortTasksByUrgency } from '@domain/task-urgency.core';
import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import type { api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import type { Identified } from './repeated-creation.core';

type TaskRow = BandRow<'tasks'>;
type TaskCreateVariables = Identified<Parameters<typeof api.api.tasks.$post>[0]['json']>;
type TaskUpdateVariables = { id: string; seen: SeenByAuthor } & Omit<
  Parameters<(typeof api.api.tasks)[':id']['$put']>[0]['json'],
  'seen'
>;

const NEW_TASK_DEFAULTS: Omit<TaskRow, 'id' | 'title'> = {
  notes: '',
  status: 'todo',
  assigneeId: null,
  songId: null,
  sessionId: null,
  dueDate: null,
};

// @FollowsBlueprint query-band-read
export function useTasksList() {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query.from({ task: collections.tasks }).orderBy(({ task }) => task.id),
  );
  return useBandRead(
    ['tasks'],
    useMemo(() => ({ tasks: sortTasksByUrgency(rows) }), [rows]),
  );
}

// @FollowsBlueprint query-band-change
export function useCreateTask() {
  const { tasks } = readBand().collections;
  return useBandChange((variables: TaskCreateVariables) =>
    changeBand('createTask', () => {
      tasks.insert({ ...NEW_TASK_DEFAULTS, ...variables });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateTask() {
  const { tasks } = readBand().collections;
  return useBandChange(({ id, seen, ...patch }: TaskUpdateVariables) =>
    changeBandRow('updateTask', 'tasks', id, {
      patch,
      draw: () => {
        tasks.update(id, (task) => {
          Object.assign(task, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteTask() {
  const { tasks } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteTask', () => {
      const isListed = tasks.has(id);
      if (isListed) tasks.delete(id);
    }),
  );
}
