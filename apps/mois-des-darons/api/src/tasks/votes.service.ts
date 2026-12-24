import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import type { Vote } from '@domain/competition.types';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import type { TaskReading, TaskView } from './task-view.core';
import { getTask } from './tasks.service';
import { assertVoteIsOpen } from './vote-gate.core';
import {
  listVoteRowsOfTask,
  lockSubmittedAt,
  runVoteTransaction,
  upsertVote,
} from './votes.repository';

export { changeTaskLimit, readRequestNow, refuseInvalidInput } from './tasks.service';

// @FollowsBlueprint service-orchestration
export async function castVote(
  taskId: string,
  vote: Vote,
  reading: TaskReading,
): Promise<TaskView> {
  addWideEventFields({ 'task.id': taskId });
  assertCompetitionIsOpen(reading.now);
  await runVoteTransaction(async (executor) => {
    const submittedAt = await lockSubmittedAt(executor, taskId);
    const votes = await listVoteRowsOfTask(taskId, executor);
    addWideEventFields({ 'vote.count_before': votes.length });
    assertVoteIsOpen(submittedAt, votes, reading.now);
    await upsertVote(executor, {
      taskId,
      adminId: reading.viewerId,
      kind: vote.kind,
      points: vote.kind === 'points' ? vote.points : null,
      castAt: reading.now,
    });
  });
  recordProductEvent({ event: 'vote_cast' });
  return await getTask(taskId, reading);
}
