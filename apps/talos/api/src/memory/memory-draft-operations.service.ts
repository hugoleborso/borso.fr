import { TalosError } from '../helpers/errors/talos-error.types';
import type { ChangeOperation } from './memory-changes.schema';
import { findDraft, findDraftForUpdate } from './memory-drafts.repository';
import type { OperationContext, OperationOutcome } from './memory-entity-operations.service';
import { isDraftVisible } from './memory-page.core';
import { planDraftRemoval, planDraftStatus } from './memory-plans.core';
import { refuseUnknown } from './memory-record-operations.service';
import type { MemoryExecutor } from './memory.repository';
import { upsertDraft } from './memory-write.repository';

type OperationOf<Name extends ChangeOperation['op']> = Extract<ChangeOperation, { op: Name }>;

// @FollowsBlueprint service-orchestration
// eslint-disable-next-line borso/api-slice-adds-wide-event-fields -- memory-changes.service.ts adds every operation and its status as memory.operations
export async function upsertDraftOperation(
  context: OperationContext,
  operation: OperationOf<'draft.upsert'>,
): Promise<OperationOutcome> {
  const before = await findDraft(context.executor, operation.slug);
  const after = {
    slug: operation.slug,
    channel: operation.channel,
    recipients: operation.recipients,
    subject: operation.subject ?? null,
    link: operation.link ?? null,
    status: operation.status,
    createdOn: operation.createdOn,
    sentOn: operation.sentOn ?? null,
    sourceRef: operation.sourceRef ?? null,
    proposalSlug: operation.proposalSlug ?? null,
    attributes: JSON.stringify(operation.attributes ?? {}),
    body: operation.body,
    updatedAt: context.now,
  };
  await upsertDraft(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}

async function getVisibleDraft(executor: MemoryExecutor, slug: string) {
  const draft = await findDraftForUpdate(executor, slug);
  if (draft === null || !isDraftVisible(draft)) return refuseUnknown('brouillon', slug);
  return draft;
}

export async function removeDraftOperation(
  context: OperationContext,
  operation: OperationOf<'draft.delete'>,
): Promise<OperationOutcome> {
  const before =
    (await findDraftForUpdate(context.executor, operation.slug)) ??
    refuseUnknown('brouillon', operation.slug);
  const plan = planDraftRemoval(before, context.now);
  if (plan.status === 'unchanged') {
    return { status: 'unchanged', before, after: before, isRecorded: false };
  }
  await upsertDraft(context.executor, plan.after);
  return { status: 'updated', before, after: plan.after };
}

export async function changeDraftStatusOperation(
  context: OperationContext,
  operation: OperationOf<'draft.status'>,
): Promise<OperationOutcome> {
  const before = await getVisibleDraft(context.executor, operation.slug);
  if (operation.expectedStatus !== undefined && operation.expectedStatus !== before.status) {
    throw new TalosError('memory-conflict', {
      message: `statut attendu périmé : ${operation.slug}`,
    });
  }
  const after = {
    ...before,
    ...planDraftStatus(before, operation.status, operation.sentOn),
    status: operation.status,
    updatedAt: context.now,
  };
  await upsertDraft(context.executor, after);
  return { status: 'updated', before, after };
}
