import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { randomUUID } from 'node:crypto';
import type { TaskLimit } from '@domain/competition.types';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { alertAdmins } from '../notifications/notifications.service';
import { projectTask, type TaskReading, type TaskView } from './task-view.core';
import { didUpdateTaskLimit, findTaskRow, insertTask, listTaskRows } from './tasks.repository';
import type { TaskProposal } from './tasks.schema';
import { listVoteRows } from './votes.repository';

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
  assertCompetitionIsOpen(reading.now);
  const id = randomUUID();
  addWideEventFields({ 'task.id': id, 'task.limit': proposal.limit });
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
  limit: TaskLimit,
  reading: TaskReading,
): Promise<TaskView> {
  assertCompetitionIsOpen(reading.now);
  addWideEventFields({ 'task.id': taskId, 'task.limit': limit });
  const isTaskKnown = await didUpdateTaskLimit(taskId, limit);
  if (!isTaskKnown) throw new CompetitionRefusalError('task-not-found');
  return await getTask(taskId, reading);
}
