/** @Feature tasks */

import { nextStatusAfterToggle } from '@domain/task-status.core';
import { useSyncExternalStore, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { lockFormDuring, whenSaved } from '../../lib/saving-follow-up.setup';
import { getCurrentTime, readServerTime, subscribeClock } from '../../clock.store';
import { formatDueDate, isDueDatePast } from '../../lib/formatters.utils';
import { useCreateTask, useDeleteTask, useUpdateTask } from '../../lib/queries/tasks.queries';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { useSessionLabel } from '../../lib/session-label.hook';
import {
  blankTaskFormFor,
  newTaskDraftKey,
  findSongTitle,
  formValuesFromTask,
  payloadFromFormValues,
  selectFormAfterDeletion,
  selectTaskChange,
  type TaskFormShape,
  type TaskShape,
} from '../../routes/band/band-tasks.core';
import { useNewRecordId } from '../molecules/new-record-id.hook';

export interface OpenTaskSheet {
  readonly draftKey: string;
  readonly values: TaskFormShape;
  readonly seen: TaskShape | null;
  readonly isEditing: boolean;
}

export interface TaskSheetController {
  readonly openSheet: OpenTaskSheet | null;
  readonly pendingDeletionId: string | null;
  readonly openNewTask: (sessionId?: string | null) => void;
  readonly openTask: (task: TaskShape) => void;
  readonly toggleDone: (task: TaskShape) => void;
  readonly requestDeletion: (task: TaskShape) => void;
  readonly save: (values: TaskFormShape, seen: TaskShape | null) => Promise<void>;
  readonly close: () => void;
  readonly confirmDeletion: () => void;
  readonly cancelDeletion: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useTaskSheet(): TaskSheetController {
  const createTask = useCreateTask();
  const newTask = useNewRecordId();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const [openSheet, setOpenSheet] = useState<OpenTaskSheet | null>(null);
  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(null);
  const editedTaskId = openSheet?.isEditing === true ? openSheet.draftKey : null;

  const close = (): void => {
    setOpenSheet(null);
  };

  const save = async (values: TaskFormShape, seen: TaskShape | null): Promise<void> => {
    const taskWrite = payloadFromFormValues(values);
    if (taskWrite === null) return;
    await whenSaved(
      seen === null
        ? lockFormDuring(createTask.mutateAsync({ id: newTask.id, ...taskWrite }))
        : updateTask.mutateAsync({
            id: seen.id,
            ...selectTaskChange(taskWrite, seen),
            seen: { ...seen },
          }),
      close,
    );
  };

  const applyDeletionEffect = {
    'keep-form': (): void => undefined,
    'clear-form': close,
  } as const;

  const confirmDeletion = (): void => {
    if (pendingDeletionId === null) return;
    deleteTask.mutate({ id: pendingDeletionId });
    applyDeletionEffect[selectFormAfterDeletion(editedTaskId, pendingDeletionId)]();
    setPendingDeletionId(null);
  };

  return {
    openSheet,
    pendingDeletionId,
    openNewTask: (sessionId = null) => {
      newTask.renew();
      setOpenSheet({
        draftKey: newTaskDraftKey(sessionId),
        values: blankTaskFormFor(sessionId),
        seen: null,
        isEditing: false,
      });
    },
    openTask: (task) => {
      setOpenSheet({
        draftKey: task.id,
        values: formValuesFromTask(task),
        seen: task,
        isEditing: true,
      });
    },
    toggleDone: (task) => {
      updateTask.mutate({
        id: task.id,
        status: nextStatusAfterToggle(task.status),
        // Stryker disable next-line StringLiteral: equivalent mutant, the compiler refuses any other string and readSubject skips a seen that is no object, so the request sent is the same.
        seen: 'as-shown',
      });
    },
    requestDeletion: (task) => {
      setPendingDeletionId(task.id);
    },
    save,
    close,
    confirmDeletion,
    cancelDeletion: () => {
      setPendingDeletionId(null);
    },
  };
}

export interface TaskRowLabels {
  readonly dueLabelOf: (task: TaskShape) => string | null;
  readonly isOverdue: (task: TaskShape) => boolean;
  readonly songTitleOf: (task: TaskShape) => string | null;
}

export function useTaskRowLabels(
  songs: readonly { readonly id: string; readonly title: string }[] | undefined,
): TaskRowLabels {
  const { i18n } = useTranslation();
  const nowEpochMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  return {
    dueLabelOf: (task) => formatDueDate(task.dueDate, i18n.language),
    isOverdue: (task) => isDueDatePast(task.dueDate, nowEpochMs),
    songTitleOf: (task) => findSongTitle(songs, task.songId),
  };
}

export interface TaskSessionOption {
  readonly id: string;
  readonly label: string;
}

export function useTaskSessionOptions(): readonly TaskSessionOption[] | undefined {
  const sessionsQuery = useSessionsList();
  const labelOf = useSessionLabel();
  return sessionsQuery.data?.sessions.map((session) => ({
    id: session.id,
    label: labelOf(session),
  }));
}
