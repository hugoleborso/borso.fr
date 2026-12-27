import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { randomUUID } from 'node:crypto';
import {
  assertCompetitionIsOpen,
  assertCompetitionIsRunning,
} from '../helpers/competition/competition-gate.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { getMember } from '../members/members.service';
import { assertPhotoCanBeUsed, mintPhotoReadAddress } from '../photos/photos.service';
import type { TaskReading } from '../tasks/task-view.core';
import { pickTaskId } from '../tasks/task-tool.core';
import { getTask, listTasks, lockExistingTask } from '../tasks/tasks.service';
import { getReadableProofKey, type SuccessViewer } from './proof-access.core';
import { assertLimitIsNotReached } from './success-limit.core';
import { confirmDeclaration, projectFeedForTool, projectSuccessForTool } from './success-tool.core';
import { projectSuccesses, type StoredSuccess, type SuccessView } from './success-view.core';
import {
  didRefuseSuccess,
  findSuccessRow,
  insertSuccess,
  listSuccessRows,
  listValidDeclarations,
  runDeclarationTransaction,
  touchMemberTask,
} from './successes.repository';
import type { SuccessDeclaration, SuccessListToolInput } from './successes.schema';

export { defineTool } from '../mcp/mcp.service';
export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

async function getSuccessRow(successId: string): Promise<StoredSuccess> {
  addWideEventFields({ 'success.id': successId });
  const row = await findSuccessRow(successId);
  if (row === null) throw new CompetitionRefusalError('success-not-found');
  return row;
}

async function getViewer(viewerId: string): Promise<SuccessViewer> {
  const { isAdmin } = await getMember(viewerId);
  return { viewerId, isViewerAdmin: isAdmin };
}

async function getSuccess(successId: string, reading: TaskReading): Promise<SuccessView> {
  const [row, viewer] = await Promise.all([getSuccessRow(successId), getViewer(reading.viewerId)]);
  const [success] = projectSuccesses([row], [await getTask(row.taskId, reading)], viewer);
  if (success === undefined) throw new CompetitionRefusalError('success-not-found');
  return success;
}

export async function listSuccesses(reading: TaskReading): Promise<readonly SuccessView[]> {
  const [rows, tasks, viewer] = await Promise.all([
    listSuccessRows(),
    listTasks(reading),
    getViewer(reading.viewerId),
  ]);
  addWideEventFields({ 'success.listed': rows.length });
  return projectSuccesses(rows, tasks, viewer);
}

// @FollowsBlueprint service-orchestration
export async function declareSuccess(
  declaration: SuccessDeclaration,
  reading: TaskReading,
): Promise<SuccessView> {
  const { taskId, proofKey } = declaration;
  const { viewerId: memberId, now } = reading;
  addWideEventFields({ 'task.id': taskId, 'success.has_proof': proofKey !== undefined });
  assertCompetitionIsRunning(now);
  const task = await getTask(taskId, reading);
  if (task.status.kind !== 'adopted') throw new CompetitionRefusalError('task-not-adopted');
  const hasProof = proofKey !== undefined;
  if (hasProof) {
    await assertPhotoCanBeUsed({ objectKey: proofKey, purpose: 'proof', memberId });
  }
  const id = randomUUID();
  addWideEventFields({
    'success.id': id,
    'success.is_proof_admins_only': declaration.isProofAdminsOnly,
  });
  await runDeclarationTransaction(async (executor) => {
    await lockExistingTask(executor, taskId);
    await touchMemberTask(executor, { taskId, memberId, touchedAt: now });
    const validDeclarations = await listValidDeclarations(executor, taskId, memberId);
    assertLimitIsNotReached(task.limit, validDeclarations, now);
    await insertSuccess(executor, {
      id,
      taskId,
      memberId,
      declaredAt: now,
      proofKey: proofKey ?? null,
      isProofAdminsOnly: hasProof && declaration.isProofAdminsOnly,
    });
  });
  recordProductEvent({ event: 'success_declared', hasProof });
  return await getSuccess(id, reading);
}

export async function refuseSuccess(
  successId: string,
  reason: string,
  reading: TaskReading,
): Promise<SuccessView> {
  addWideEventFields({ 'success.id': successId });
  assertCompetitionIsOpen(reading.now);
  await getSuccessRow(successId);
  const isRefusedNow = await didRefuseSuccess(successId, {
    refusedAt: reading.now,
    refusedBy: reading.viewerId,
    refusalReason: reason,
  });
  if (!isRefusedNow) throw new CompetitionRefusalError('success-already-refused');
  recordProductEvent({ event: 'success_refused' });
  return await getSuccess(successId, reading);
}

export async function mintProofAddress(successId: string, viewerId: string): Promise<string> {
  const [success, viewer] = await Promise.all([getSuccessRow(successId), getViewer(viewerId)]);
  return await mintPhotoReadAddress(getReadableProofKey(success, viewer));
}

export async function listSuccessesForTool(page: SuccessListToolInput, reading: TaskReading) {
  const feed = projectFeedForTool(await listSuccesses(reading), page);
  addWideEventFields({ 'success.returned': feed.successes.length });
  return feed;
}

export async function declareSuccessForTool(taskReference: string, reading: TaskReading) {
  const taskId = pickTaskId(await listTasks(reading), taskReference);
  return confirmDeclaration(await declareSuccess({ taskId, isProofAdminsOnly: false }, reading));
}

export async function refuseSuccessForTool(
  successId: string,
  reason: string,
  reading: TaskReading,
) {
  return projectSuccessForTool(await refuseSuccess(successId, reason, reading));
}
