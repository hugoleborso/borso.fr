/** @Feature tasks */

import { pickFields, selectTypedFields } from '../../lib/form-values.utils';
import { findKnown, indexRows } from '../../lib/found-row.utils';
import {
  countOpenTasks,
  DEFAULT_TASK_STATUS,
  isTaskOpen,
  type TaskStatus,
} from '@domain/task-status.core';

export interface TaskShape {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly status: TaskStatus;
  readonly assigneeId: string | null;
  readonly songId: string | null;
  readonly sessionId: string | null;
  readonly dueDate: string | null;
}

export interface MemberShape {
  readonly id: string;
  readonly firstName: string;
  readonly color: string;
}

export interface MemberTaskGroup {
  readonly memberId: string | null;
  readonly memberName: string;
  readonly memberColor: string;
  readonly tasks: readonly TaskShape[];
  readonly openCount: number;
}

export const TASK_STATUS_LABEL_KEY = {
  todo: 'tasks.statusTodo',
  doing: 'tasks.statusDoing',
  done: 'tasks.statusDone',
} as const satisfies Record<TaskStatus, string>;

export interface DueTask {
  readonly status: TaskStatus;
  readonly isOverdue: boolean;
}

export function isDueDateLate(task: DueTask): boolean {
  return task.isOverdue && isTaskOpen(task);
}

export const UNASSIGNED_COLUMN_COLOR = '#8a8178';

function tasksOf(tasks: readonly TaskShape[], memberId: string | null): readonly TaskShape[] {
  return tasks.filter((task) => task.assigneeId === memberId);
}

// @FollowsBlueprint core-view-projection
export function groupTasksByMember(
  tasks: readonly TaskShape[],
  members: readonly MemberShape[],
  unassignedLabel: string,
): readonly MemberTaskGroup[] {
  const assignedGroups = members.map((member) => {
    const memberTasks = tasksOf(tasks, member.id);
    return {
      memberId: member.id,
      memberName: member.firstName,
      memberColor: member.color,
      tasks: memberTasks,
      openCount: countOpenTasks(memberTasks),
    };
  });
  const unassignedTasks = tasksOf(tasks, null);
  if (unassignedTasks.length === 0) return assignedGroups;
  return [
    ...assignedGroups,
    {
      memberId: null,
      memberName: unassignedLabel,
      memberColor: UNASSIGNED_COLUMN_COLOR,
      tasks: unassignedTasks,
      openCount: countOpenTasks(unassignedTasks),
    },
  ];
}

// @FollowsBlueprint core-decision
export function findTaskGroup(
  groups: readonly MemberTaskGroup[],
  pickedMemberId: string | null | undefined,
): MemberTaskGroup | null {
  return groups.find((group) => group.memberId === pickedMemberId) ?? groups[0] ?? null;
}

export function selectTasksOfSession(
  tasks: readonly TaskShape[],
  sessionId: string,
): readonly TaskShape[] {
  return tasks.filter((task) => task.sessionId === sessionId);
}

export function findAssignee(
  members: readonly MemberShape[] | undefined,
  assigneeId: string | null,
): { readonly name: string; readonly color: string } | null {
  const member = findKnown(indexRows(members), assigneeId);
  return member === undefined ? null : { name: member.firstName, color: member.color };
}

export function findSongTitle(
  songs: readonly { readonly id: string; readonly title: string }[] | undefined,
  songId: string | null,
): string | null {
  return findKnown(indexRows(songs), songId)?.title ?? null;
}

export type FormAfterDeletion = 'keep-form' | 'clear-form';

// @FollowsBlueprint core-view-intent
export function selectFormAfterDeletion(
  selectedTaskId: string | null,
  deletedTaskId: string,
): FormAfterDeletion {
  return selectedTaskId === deletedTaskId ? 'clear-form' : 'keep-form';
}

export interface TaskFormShape {
  readonly title: string;
  readonly notes: string;
  readonly status: TaskStatus;
  readonly assigneeId: string | null;
  readonly songId: string | null;
  readonly sessionId: string | null;
  readonly dueDate: string;
}

export const BLANK_TASK_FORM: TaskFormShape = {
  title: '',
  notes: '',
  status: DEFAULT_TASK_STATUS,
  assigneeId: null,
  songId: null,
  sessionId: null,
  dueDate: '',
};

const NEW_TASK_DRAFT_KEY = 'new';

export function newTaskDraftKey(sessionId: string | null): string {
  return sessionId === null ? NEW_TASK_DRAFT_KEY : `${NEW_TASK_DRAFT_KEY}:${sessionId}`;
}

export function blankTaskFormFor(sessionId: string | null): TaskFormShape {
  return { ...BLANK_TASK_FORM, sessionId };
}

const NOON_UTC = 'T12:00:00.000Z';
const DATE_ONLY_LENGTH = 'YYYY-MM-DD'.length;

export function toDateInputValue(iso: string | null): string {
  return iso === null ? '' : iso.slice(0, DATE_ONLY_LENGTH);
}

export function toIsoDueDate(dateInputValue: string): string | null {
  return dateInputValue === '' ? null : new Date(`${dateInputValue}${NOON_UTC}`).toISOString();
}

export function formValuesFromTask(task: TaskShape): TaskFormShape {
  return {
    title: task.title,
    notes: task.notes,
    status: task.status,
    assigneeId: task.assigneeId,
    songId: task.songId,
    sessionId: task.sessionId,
    dueDate: toDateInputValue(task.dueDate),
  };
}

export interface OpenedTask {
  readonly values: TaskFormShape;
  readonly seen: TaskShape | null;
}

export interface TaskDraft extends OpenedTask {
  readonly isRefused?: boolean | undefined;
}

export function linkedIdFromValue(value: string): string | null {
  return value === '' ? null : value;
}

// @FollowsBlueprint core-view-projection
export function closeTaskDraft(
  seen: TaskShape | null,
  values: TaskFormShape,
  earlier: TaskDraft | null,
): TaskDraft {
  const isOfThisOpening = earlier?.seen === seen;
  return { values, seen, isRefused: isOfThisOpening && earlier.isRefused };
}

// @FollowsBlueprint core-view-projection
export function resumeTaskDraft(draft: TaskDraft | null, opened: OpenedTask): OpenedTask {
  if (draft === null) return opened;
  if (draft.seen === null || opened.seen === null) return { ...opened, values: draft.values };
  const typed = selectTypedFields(draft.values, formValuesFromTask(draft.seen));
  const seen: TaskShape = { ...opened.seen };
  if (!draft.isRefused) Object.assign(seen, pickFields(draft.seen, typed));
  return { values: { ...opened.values, ...typed }, seen };
}

export interface TaskWritePayload {
  readonly title: string;
  readonly notes: string;
  readonly status: TaskStatus;
  readonly assigneeId: string | null;
  readonly songId: string | null;
  readonly sessionId: string | null;
  readonly dueDate: string | null;
}

// @FollowsBlueprint core-form-schema
export function payloadFromFormValues(values: TaskFormShape): TaskWritePayload | null {
  const title = values.title.trim();
  if (title.length === 0) return null;
  return {
    title,
    notes: values.notes,
    status: values.status,
    assigneeId: values.assigneeId,
    songId: values.songId,
    sessionId: values.sessionId,
    dueDate: toIsoDueDate(values.dueDate),
  };
}

// @FollowsBlueprint core-form-schema
export function selectTaskChange(
  taskWrite: TaskWritePayload,
  seen: TaskShape,
): Partial<TaskWritePayload> {
  return selectTypedFields(taskWrite, {
    ...seen,
    dueDate: toIsoDueDate(toDateInputValue(seen.dueDate)),
  });
}

// @FollowsBlueprint core-view-projection
export function nameTaskSent(seen: TaskShape | null, sent: TaskFormShape): TaskShape | null {
  const taskWrite = payloadFromFormValues(sent);
  if (seen === null || taskWrite === null) return seen;
  return { ...seen, ...selectTaskChange(taskWrite, seen) };
}

// @FollowsBlueprint core-view-projection
export function refuseTaskDraft(
  draft: TaskDraft | null,
  sent: TaskDraft,
  seen: TaskShape | null,
): TaskDraft {
  if (draft !== null && draft.seen !== sent.seen) return draft;
  return { ...sent, ...draft, seen, isRefused: true };
}

export const BAND_VIEW_PARAM = 'view';
export const BAND_VIEWS = ['my', 'everyone'] as const;
export type BandView = (typeof BAND_VIEWS)[number];
const DEFAULT_BAND_VIEW: BandView = 'my';

// @FollowsBlueprint core-view-intent
export function readBandView(value: string | null): BandView {
  return BAND_VIEWS.find((view) => view === value) ?? DEFAULT_BAND_VIEW;
}

export function isOwnTasksView(view: BandView): boolean {
  return view === DEFAULT_BAND_VIEW;
}

export function selectTasksOfMember(
  tasks: readonly TaskShape[],
  memberId: string | null,
): readonly TaskShape[] {
  if (memberId === null) return [];
  return tasksOf(tasks, memberId);
}
