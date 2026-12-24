import type { ChangeOperation } from './memory-changes.schema';
import {
  deleteCommitment,
  deleteRelationsTouching,
  findCommitmentForUpdate,
  unlinkTodosFromCommitment,
} from './memory-commitments.repository';
import type { OperationContext, OperationOutcome } from './memory-entity-operations.service';
import { refuseUnknown } from './memory-record-operations.service';

type OperationOf<Name extends ChangeOperation['op']> = Extract<ChangeOperation, { op: Name }>;

// @FollowsBlueprint service-orchestration
// eslint-disable-next-line borso/api-slice-adds-wide-event-fields -- memory-changes.service.ts adds every operation and its status as memory.operations
export async function removeCommitmentOperation(
  context: OperationContext,
  operation: OperationOf<'commitment.delete'>,
): Promise<OperationOutcome> {
  const commitment =
    (await findCommitmentForUpdate(context.executor, operation.slug)) ??
    refuseUnknown('engagement', operation.slug);
  const relations = await deleteRelationsTouching(context.executor, operation.slug);
  const todoIds = await unlinkTodosFromCommitment(context.executor, operation.slug);
  await deleteCommitment(context.executor, operation.slug);
  return { status: 'deleted', before: { ...commitment, relations, todoIds }, after: null };
}
