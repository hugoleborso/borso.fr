import { randomUUID } from 'node:crypto';
import { TalosError } from '../helpers/errors/talos-error.types';
import { isTaskTaken } from '../todos/todos.core';
import { appendJournalSection, appendLineUnderHeading } from './memory-changes.core';
import type { ChangeOperation } from './memory-changes.schema';
import type { OperationContext, OperationOutcome } from './memory-entity-operations.service';
import {
  planFocusSlots,
  planStatusAttributes,
  planTodoInsert,
  planTodoUpdate,
} from './memory-plans.core';
import {
  findCommitment,
  findDocument,
  findJournalEntry,
  findLastTodoPosition,
  findProposal,
  findState,
  findTodoForUpdate,
  type MemoryExecutor,
} from './memory.repository';
import { findCommitmentForUpdate } from './memory-commitments.repository';
import { listTodosOf } from './memory-files.repository';
import { appendDocumentLine } from './memory-document-append.repository';
import {
  didChangeProposalFromStatus,
  upsertCommitment,
  upsertDocument,
  upsertFocusItem,
  upsertJournalEntry,
  upsertProposal,
  upsertState,
  upsertTodo,
} from './memory-write.repository';

type OperationOf<Name extends ChangeOperation['op']> = Extract<ChangeOperation, { op: Name }>;

const FOLLOW_UP_HEADING = 'Suivi';
const DECISION_HEADING = 'Décision';
const FOCUS_UPDATED_ON_KEY = 'focus.updated_on';
const TODO_LIST_CLAIM_KEY_PREFIX = 'todos.claimed_at.';
const WEEKLY_JOURNAL_PATTERN = /-S\d{2}-hebdo$/;

// eslint-disable-next-line borso/api-slice-adds-wide-event-fields -- memory-changes.service.ts adds every operation and its status as memory.operations
export function refuseUnknown(what: string, slug: string): never {
  throw new TalosError('memory-not-found', { message: `${what} inconnu : ${slug}` });
}

// @FollowsBlueprint service-orchestration
export async function upsertCommitmentOperation(
  context: OperationContext,
  operation: OperationOf<'commitment.upsert'>,
): Promise<OperationOutcome> {
  const before = await findCommitment(context.executor, operation.slug);
  const after = {
    slug: operation.slug,
    direction: operation.direction ?? null,
    counterpart: operation.counterpart ?? null,
    action: operation.action ?? null,
    due: operation.due ?? null,
    status: operation.status,
    attributes: JSON.stringify(operation.attributes ?? {}),
    body: operation.body ?? before?.body ?? '',
    createdAt: before?.createdAt ?? context.now,
    updatedAt: context.now,
  };
  await upsertCommitment(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}

export async function changeCommitmentStatusOperation(
  context: OperationContext,
  operation: OperationOf<'commitment.status'>,
): Promise<OperationOutcome> {
  const before =
    (await findCommitment(context.executor, operation.slug)) ??
    refuseUnknown('engagement', operation.slug);
  const body =
    operation.note === undefined
      ? before.body
      : appendLineUnderHeading(
          before.body,
          FOLLOW_UP_HEADING,
          `- ${context.today} : ${operation.note}`,
        );
  const after = {
    ...before,
    status: operation.status,
    attributes: planStatusAttributes(before.attributes, operation.status),
    body,
    updatedAt: context.now,
  };
  await upsertCommitment(context.executor, after);
  return { status: 'updated', before, after };
}

async function lockLinkedCommitment(executor: MemoryExecutor, slug: string | undefined) {
  if (slug === undefined || (await findCommitmentForUpdate(executor, slug)) !== null) return;
  throw new TalosError('commitment-not-found', { message: `engagement inconnu : ${slug}` });
}

async function refuseTakenTask(
  context: OperationContext,
  todo: Parameters<typeof upsertTodo>[1],
): Promise<void> {
  await upsertState(context.executor, {
    key: `${TODO_LIST_CLAIM_KEY_PREFIX}${todo.list}`,
    value: JSON.stringify(context.now),
    updatedAt: context.now,
  });
  const stored = await listTodosOf(context.executor, todo.list);
  if (isTaskTaken(stored, todo.text, todo.addedOn ?? undefined, todo.id)) {
    throw new TalosError('todo-duplicate');
  }
}

export async function addTodoOperation(
  context: OperationContext,
  operation: OperationOf<'todo.add'>,
): Promise<OperationOutcome> {
  await lockLinkedCommitment(context.executor, operation.commitmentSlug);
  const lastPosition = await findLastTodoPosition(context.executor, operation.list);
  const after = planTodoInsert(operation, randomUUID(), lastPosition, context.today, context.now);
  const before = await findTodoForUpdate(context.executor, after.id);
  const { isUniqueInList } = operation;
  if (isUniqueInList) await refuseTakenTask(context, after);
  await upsertTodo(context.executor, after);
  return { id: after.id, status: before === null ? 'created' : 'updated', before, after };
}

async function getTodo(executor: MemoryExecutor, id: string) {
  return (await findTodoForUpdate(executor, id)) ?? refuseUnknown('todo', id);
}

export async function updateTodoOperation(
  context: OperationContext,
  operation: OperationOf<'todo.update'>,
): Promise<OperationOutcome> {
  const before = await getTodo(context.executor, operation.id);
  const after = planTodoUpdate(before, operation, context.today, context.now);
  const { isUniqueInList } = operation;
  if (isUniqueInList) await refuseTakenTask(context, after);
  await upsertTodo(context.executor, after);
  return { id: operation.id, status: 'updated', before, after };
}

export async function removeTodoOperation(
  context: OperationContext,
  operation: OperationOf<'todo.remove'>,
): Promise<OperationOutcome> {
  const before = await getTodo(context.executor, operation.id);
  const after = { ...before, removed: true, updatedAt: context.now };
  await upsertTodo(context.executor, after);
  return { id: operation.id, status: 'updated', before, after };
}

export async function replaceFocusOperation(
  context: OperationContext,
  operation: OperationOf<'focus.replace'>,
): Promise<OperationOutcome> {
  const slots = planFocusSlots(operation);
  for (const slot of slots) await upsertFocusItem(context.executor, slot);
  await upsertState(context.executor, {
    key: FOCUS_UPDATED_ON_KEY,
    value: JSON.stringify(operation.updatedOn ?? context.today),
    updatedAt: context.now,
  });
  return { status: 'updated', before: null, after: operation.items };
}

export async function upsertProposalOperation(
  context: OperationContext,
  operation: OperationOf<'proposal.upsert'>,
): Promise<OperationOutcome> {
  const before = await findProposal(context.executor, operation.slug);
  const after = {
    slug: operation.slug,
    category: operation.category,
    status: operation.status,
    title: operation.title,
    priority: operation.priority,
    createdOn: operation.createdOn,
    expiresOn: operation.expiresOn ?? null,
    attributes: JSON.stringify(operation.attributes ?? {}),
    body: operation.body,
    updatedAt: context.now,
  };
  await upsertProposal(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}

async function writeProposalStatus(
  executor: MemoryExecutor,
  operation: OperationOf<'proposal.status'>,
  after: Parameters<typeof upsertProposal>[1],
): Promise<void> {
  if (operation.expectedStatus === undefined) {
    await upsertProposal(executor, after);
    return;
  }
  if (await didChangeProposalFromStatus(executor, operation.expectedStatus, after)) return;
  throw new TalosError('memory-conflict', {
    message: `statut attendu périmé : ${operation.slug}`,
  });
}

export async function changeProposalStatusOperation(
  context: OperationContext,
  operation: OperationOf<'proposal.status'>,
): Promise<OperationOutcome> {
  const before =
    (await findProposal(context.executor, operation.slug)) ??
    refuseUnknown('proposition', operation.slug);
  const body =
    operation.decisionLine === undefined
      ? before.body
      : appendLineUnderHeading(before.body, DECISION_HEADING, operation.decisionLine);
  const after = {
    ...before,
    status: operation.status,
    attributes: planStatusAttributes(before.attributes, operation.status),
    body,
    updatedAt: context.now,
  };
  await writeProposalStatus(context.executor, operation, after);
  return { status: 'updated', before, after };
}

export async function appendJournalOperation(
  context: OperationContext,
  operation: OperationOf<'journal.append'>,
): Promise<OperationOutcome> {
  const before = await findJournalEntry(context.executor, operation.slug);
  const after = {
    slug: operation.slug,
    kind: before?.kind ?? 'daily',
    content: appendJournalSection(
      before?.content ?? null,
      operation.slug,
      operation.heading,
      operation.markdown,
    ),
    updatedAt: context.now,
  };
  await upsertJournalEntry(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}

export async function writeJournalOperation(
  context: OperationContext,
  operation: OperationOf<'journal.write'>,
): Promise<OperationOutcome> {
  const before = await findJournalEntry(context.executor, operation.slug);
  const inferredKind = WEEKLY_JOURNAL_PATTERN.test(operation.slug) ? 'weekly' : 'daily';
  const after = {
    slug: operation.slug,
    kind: operation.kind ?? inferredKind,
    content: operation.content,
    updatedAt: context.now,
  };
  await upsertJournalEntry(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}

export async function writeDocumentOperation(
  context: OperationContext,
  operation: OperationOf<'document.write'>,
): Promise<OperationOutcome> {
  const before = await findDocument(context.executor, operation.slug);
  const after = {
    slug: operation.slug,
    content: operation.content,
    contentType: operation.contentType ?? before?.contentType ?? 'markdown',
    updatedAt: context.now,
  };
  await upsertDocument(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}

export async function appendDocumentOperation(
  context: OperationContext,
  operation: OperationOf<'document.append'>,
): Promise<OperationOutcome> {
  const before = await findDocument(context.executor, operation.slug);
  await appendDocumentLine(context.executor, {
    slug: operation.slug,
    line: operation.line,
    now: context.now,
  });
  const after = { slug: operation.slug, line: operation.line };
  return { status: before === null ? 'created' : 'updated', before, after };
}

export async function setStateOperation(
  context: OperationContext,
  operation: OperationOf<'state.set'>,
): Promise<OperationOutcome> {
  const before = await findState(context.executor, operation.key);
  const after = {
    key: operation.key,
    value: JSON.stringify(operation.value),
    updatedAt: context.now,
  };
  await upsertState(context.executor, after);
  return { status: before === null ? 'created' : 'updated', before, after };
}
