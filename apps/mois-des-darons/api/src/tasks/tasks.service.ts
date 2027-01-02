import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { randomUUID } from 'node:crypto';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import type { DatabaseExecutor } from '../database/client';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { alertAdmins } from '../notifications/notifications.service';
import { projectTask, type TaskReading, type TaskView } from './task-view.core';
import { didUpdateTaskLimit, findTaskRow, insertTask, listTaskRows } from './tasks.repository';
import type { TaskLimitChange, TaskProposal } from './tasks.schema';
import { assertTaskCanBeDeleted } from './vote-gate.core';
import {
  deleteTaskRows,
  hasSuccess,
  listVoteRows,
  listVoteRowsOfTask,
  lockTask,
  runVoteTransaction,
} from './votes.repository';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export async function listTasks(reading: TaskReading): Promise<readonly TaskView[]> {
  const [tasks, votes] = await Promise.all([listTaskRows(), listVoteRows()]);
  addWideEventFields({ 'task.listed': tasks.length });
  return tasks.map((task) => projectTask(task, votes, reading));
}

export async function getTask(taskId: string, reading: TaskReading): Promise<TaskView> {
  addWideEventFields({ 'task.id': taskId });
  const [task, votes] = await Promise.all([findTaskRow(taskId), listVoteRows()]);
  if (task === null) throw new CompetitionRefusalError('task-not-found');
  return projectTask(task, votes, reading);
}

// @FollowsBlueprint service-orchestration
export async function proposeTask(proposal: TaskProposal, reading: TaskReading): Promise<TaskView> {
  const id = randomUUID();
  addWideEventFields({ 'task.id': id, 'task.limit': proposal.limit });
  assertCompetitionIsOpen(reading.now);
  await insertTask({
    id,
    title: proposal.title,
    detail: proposal.detail,
    limit: proposal.limit,
    proposedBy: reading.viewerId,
    submittedAt: reading.now,
  });
  recordProductEvent({ event: 'task_proposed', limit: proposal.limit });
  await alertAdmins({ taskId: id, title: proposal.title });
  return await getTask(id, reading);
}

export async function changeTaskLimit(
  taskId: string,
  { limit, seen }: TaskLimitChange,
  reading: TaskReading,
): Promise<TaskView> {
  addWideEventFields({ 'task.id': taskId, 'task.limit': limit });
  assertCompetitionIsOpen(reading.now);
  const isChanged = await didUpdateTaskLimit(taskId, limit, seen.limit);
  const task = await getTask(taskId, reading);
  if (!isChanged) throw new CompetitionRefusalError('task-limit-changed');
  return task;
}

export async function lockExistingTask(executor: DatabaseExecutor, taskId: string): Promise<void> {
  const task = await lockTask(executor, taskId);
  if (task === null) throw new CompetitionRefusalError('task-not-found');
}

export async function deleteTask(taskId: string, reading: TaskReading): Promise<void> {
  addWideEventFields({ 'task.id': taskId });
  assertCompetitionIsOpen(reading.now);
  await runVoteTransaction(async (executor) => {
    const task = await lockTask(executor, taskId);
    const votes = await listVoteRowsOfTask(taskId, executor);
    addWideEventFields({ 'vote.count_before': votes.length });
    assertTaskCanBeDeleted(task, votes, reading);
    const isDeclared = await hasSuccess(executor, taskId);
    if (isDeclared) throw new CompetitionRefusalError('vote-closed');
    await deleteTaskRows(executor, taskId);
  });
  recordProductEvent({ event: 'task_deleted' });
}
