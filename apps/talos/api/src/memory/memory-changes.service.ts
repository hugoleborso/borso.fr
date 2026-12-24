import { randomUUID } from 'node:crypto';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { TalosError } from '../helpers/errors/talos-error.types';
import {
  chunkOperations,
  composeEventSummary,
  isEventRecorded,
  isRetryableConflict,
  MAXIMUM_CONFLICT_ATTEMPTS,
  type OperationChunk,
  selectOperationSubject,
} from './memory-changes.core';
import {
  type ChangeOperation,
  changeOperationSchema,
  type ChangeRequest,
} from './memory-changes.schema';
import {
  addAliasOperation,
  addCitationOperation,
  addFactOperation,
  addRelationOperation,
  addSourceOperation,
  addVerbOperation,
  archiveEntityOperation,
  closeFactOperation,
  closeRelationOperation,
  confirmFactOperation,
  confirmRelationOperation,
  type OperationContext,
  type OperationOutcome,
  renameEntityOperation,
  upsertEntityOperation,
} from './memory-entity-operations.service';
import {
  type ChangeResponse,
  composeChangeResponse,
  composeUnfinishedResponse,
  isBatchRunning,
  type OperationResult,
  readStoredResponse,
} from './memory-changes-response.core';
import { composeEventId } from './memory-event-id.core';
import { hasSecret } from './memory-guards.core';
import {
  addTodoOperation,
  appendDocumentOperation,
  appendJournalOperation,
  changeCommitmentStatusOperation,
  changeProposalStatusOperation,
  removeTodoOperation,
  replaceFocusOperation,
  setStateOperation,
  updateTodoOperation,
  upsertCommitmentOperation,
  upsertProposalOperation,
  writeDocumentOperation,
  writeJournalOperation,
} from './memory-record-operations.service';
import { removeCommitmentOperation } from './memory-commitment-operations.service';
import {
  changeDraftStatusOperation,
  removeDraftOperation,
  upsertDraftOperation,
} from './memory-draft-operations.service';
import { findChangeBatch, type MemoryExecutor } from './memory.repository';
import {
  didClaimChangeBatch,
  insertEvent,
  runInMemoryTransaction,
  updateChangeBatchResult,
} from './memory-write.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const MAXIMUM_BATCH_READS = 20;
const BATCH_READ_INTERVAL_MILLISECONDS = 250;

type OperationName = ChangeOperation['op'];
type OperationOf<Name extends OperationName> = Extract<ChangeOperation, { op: Name }>;
type OperationHandler<Name extends OperationName> = (
  context: OperationContext,
  operation: OperationOf<Name>,
) => Promise<OperationOutcome>;

const OPERATION_HANDLERS: { readonly [Name in OperationName]: OperationHandler<Name> } = {
  'entity.upsert': upsertEntityOperation,
  'entity.archive': archiveEntityOperation,
  'entity.rename': renameEntityOperation,
  'alias.add': addAliasOperation,
  'fact.add': addFactOperation,
  'fact.close': closeFactOperation,
  'fact.confirm': confirmFactOperation,
  'relation.add': addRelationOperation,
  'relation.close': closeRelationOperation,
  'relation.confirm': confirmRelationOperation,
  'verb.add': addVerbOperation,
  'source.add': addSourceOperation,
  'citation.add': addCitationOperation,
  'commitment.upsert': upsertCommitmentOperation,
  'commitment.status': changeCommitmentStatusOperation,
  'commitment.delete': removeCommitmentOperation,
  'todo.add': addTodoOperation,
  'todo.update': updateTodoOperation,
  'todo.remove': removeTodoOperation,
  'focus.replace': replaceFocusOperation,
  'proposal.upsert': upsertProposalOperation,
  'proposal.status': changeProposalStatusOperation,
  'draft.upsert': upsertDraftOperation,
  'draft.status': changeDraftStatusOperation,
  'draft.delete': removeDraftOperation,
  'journal.append': appendJournalOperation,
  'journal.write': writeJournalOperation,
  'document.write': writeDocumentOperation,
  'document.append': appendDocumentOperation,
  'state.set': setStateOperation,
};

export interface ChangeCaller {
  readonly tokenName: string | null;
  readonly now: Date;
}

async function applyOperation<Name extends OperationName>(
  context: OperationContext,
  operation: OperationOf<Name>,
): Promise<OperationOutcome> {
  const handler: OperationHandler<Name> = OPERATION_HANDLERS[operation.op];
  return await handler(context, operation);
}

function validateOperations(request: ChangeRequest): ChangeOperation[] {
  if (hasSecret([request.summary, request.actor, request.runId])) {
    throw new TalosError('memory-refused', {
      message: 'secret détecté : rien n’a été écrit',
      extra: { operationIndex: null, issues: [] },
    });
  }
  return request.operations.map((candidate, operationIndex) => {
    const operation = changeOperationSchema.safeParse(candidate);
    if (!operation.success) {
      throw new TalosError('memory-refused', {
        message: 'opération invalide',
        extra: { operationIndex, issues: operation.error.issues },
      });
    }
    if (hasSecret(operation.data)) {
      throw new TalosError('memory-refused', {
        message: 'secret détecté : rien n’a été écrit',
        extra: { operationIndex, issues: [] },
      });
    }
    return operation.data;
  });
}

const writtenEvents = { count: 0 };

function composeNextEventId(occurredAt: Date): string {
  writtenEvents.count += 1;
  return composeEventId(occurredAt, writtenEvents.count, randomUUID());
}

async function applyChunk(
  executor: MemoryExecutor,
  request: ChangeRequest,
  operations: readonly ChangeOperation[],
  chunk: OperationChunk,
  caller: ChangeCaller,
): Promise<OperationResult[]> {
  const context = { executor, now: caller.now, today: formatParisDate(caller.now) };
  const appliedResults: OperationResult[] = [];
  for (let index = chunk.from; index <= chunk.to; index += 1) {
    const operation = operations[index];
    if (operation === undefined) continue;
    const outcome = await applyOperation(context, operation);
    const subject = selectOperationSubject(operation);
    const isRecorded = isEventRecorded(outcome);
    if (isRecorded)
      await insertEvent(executor, {
        id: composeNextEventId(caller.now),
        occurredAt: caller.now,
        actor: request.actor,
        tokenName: caller.tokenName,
        runId: request.runId ?? null,
        operation: operation.op,
        objectType: subject.objectType,
        objectId: outcome.id ?? subject.objectId,
        before: outcome.before === null ? null : JSON.stringify(outcome.before),
        after: outcome.after === null ? null : JSON.stringify(outcome.after),
        summary: composeEventSummary(operation, subject.objectId, request.summary, index),
      });
    appliedResults.push({
      index,
      op: operation.op,
      ...(outcome.id === undefined ? {} : { id: outcome.id }),
      status: outcome.status,
    });
  }
  return appliedResults;
}

async function applyChunkWithRetry<Outcome>(
  work: () => Promise<Outcome>,
  attempt = 1,
): Promise<Outcome> {
  try {
    return await work();
  } catch (error) {
    if (attempt >= MAXIMUM_CONFLICT_ATTEMPTS || !isRetryableConflict(error)) throw error;
    addWideEventFields({ 'memory.write_attempts': attempt + 1 });
    return await applyChunkWithRetry(work, attempt + 1);
  }
}

async function didClaimBatch(
  executor: MemoryExecutor,
  request: ChangeRequest,
  caller: ChangeCaller,
  chunks: readonly OperationChunk[],
): Promise<boolean> {
  return await didClaimChangeBatch(executor, {
    idempotencyKey: request.idempotencyKey,
    runId: request.runId ?? null,
    actor: request.actor,
    appliedAt: caller.now,
    result: JSON.stringify(composeUnfinishedResponse([], chunks, [])),
  });
}

async function readAppliedBatch(
  idempotencyKey: string,
  remainingReads = MAXIMUM_BATCH_READS,
): Promise<ChangeResponse | null> {
  const stored = await findChangeBatch(idempotencyKey);
  if (stored === null) return null;
  const response = readStoredResponse(stored.result);
  const isRunning = isBatchRunning(response, stored.appliedAt, new Date());
  if (!isRunning) return response;
  if (remainingReads === 0) throw new TalosError('memory-batch-running');
  await new Promise((resolve) => setTimeout(resolve, BATCH_READ_INTERVAL_MILLISECONDS));
  return await readAppliedBatch(idempotencyKey, remainingReads - 1);
}

async function replayBatchAppliedMeanwhile(idempotencyKey: string): Promise<ChangeResponse> {
  const applied = await readAppliedBatch(idempotencyKey);
  if (applied === null) throw new TalosError('memory-conflict');
  return applied;
}

// @FollowsBlueprint service-orchestration
export async function applyChanges(
  request: ChangeRequest,
  caller: ChangeCaller,
): Promise<ChangeResponse> {
  const alreadyApplied = await readAppliedBatch(request.idempotencyKey);
  addWideEventFields({
    'memory.is_replayed': alreadyApplied !== null,
    'memory.operations_asked': request.operations.length,
  });
  if (alreadyApplied !== null) return alreadyApplied;
  const operations = validateOperations(request);
  const chunks = chunkOperations(operations);
  const appliedResults: OperationResult[] = [];
  const committed = chunks.map(() => false);
  for (const [chunkIndex, chunk] of chunks.entries()) {
    const isLastChunk = chunkIndex === chunks.length - 1;
    const committedAfterChunk = chunks.map((_chunk, index) => index <= chunkIndex);
    try {
      const applied = await applyChunkWithRetry(() =>
        runInMemoryTransaction(async (executor) => {
          const isOwnBatch =
            chunkIndex > 0 || (await didClaimBatch(executor, request, caller, chunks));
          if (!isOwnBatch) return null;
          const chunkResults = await applyChunk(executor, request, operations, chunk, caller);
          const appliedSoFar = [...appliedResults, ...chunkResults];
          const response = isLastChunk
            ? composeChangeResponse(appliedSoFar, chunks, committedAfterChunk, null)
            : composeUnfinishedResponse(appliedSoFar, chunks, committedAfterChunk);
          await updateChangeBatchResult(executor, request.idempotencyKey, JSON.stringify(response));
          return chunkResults;
        }),
      );
      if (applied === null) return await replayBatchAppliedMeanwhile(request.idempotencyKey);
      addWideEventFields({
        'memory.operations': applied.map((result) => result.op),
        'memory.operation_statuses': applied.map((result) => result.status),
      });
      appliedResults.push(...applied);
      committed[chunkIndex] = true;
    } catch (error) {
      addWideEventFields({ 'memory.failed_chunk': chunkIndex, 'memory.chunks': chunks.length });
      if (chunkIndex === 0) throw error;
      const partial = composeChangeResponse(appliedResults, chunks, committed, error);
      await runInMemoryTransaction(async (executor) => {
        await updateChangeBatchResult(executor, request.idempotencyKey, JSON.stringify(partial));
      });
      return partial;
    }
  }
  return composeChangeResponse(appliedResults, chunks, committed, null);
}
