import { randomUUID } from 'node:crypto';
import { TalosError } from '../helpers/errors/talos-error.types';
import { readTalosSecret } from '../helpers/secrets/secrets.setup';
import { applyChanges, type ChangeCaller } from '../memory/memory-changes.service';
import type { ChangeOperation, ChangeRequest } from '../memory/memory-changes.schema';
import type { OperationStatus } from '../memory/memory-changes-response.core';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import {
  buildCompleteTodoOperation,
  buildDraftOperation,
  buildFrictionOperation,
  buildJournalOperation,
  buildTodoOperation,
  type Friction,
  FRICTION_LOG_SLUG,
  type VoiceDraft,
  type VoiceJournalEntry,
  type VoiceTodo,
} from './voice-operations.core';
import { readMemoryPage } from '../memory/memory-page.service';
import {
  composeMemoryContext,
  exportMemory,
  findMemoryDocumentContent,
  listSkills,
  readActivation,
  readContextSection,
  readSkill,
  lintMemory,
  readMemoryDocument,
  readMemoryState,
  readMemoryStatus,
  readNeighbours,
  readPath,
  runMemoryQuery,
  searchMemory,
} from '../memory/memory-read.service';
import {
  AGENT_TOKEN_NAMES,
  ASSISTANT_ACTOR,
  ASSISTANT_TOKEN_NAME,
  type AgentTokenName,
  selectAgentTokenName,
} from './agent-token.core';

const ASSISTANT_IDEMPOTENCY_PREFIX = 'mcp-';
const DRAFT_SUFFIX_LENGTH = 6;

// @FollowsBlueprint service-orchestration
export async function authorizeAgent(
  authorizationHeader: string | undefined,
): Promise<AgentTokenName> {
  const configured = await Promise.all(
    AGENT_TOKEN_NAMES.map(async (name) => ({
      name,
      value: await readTalosSecret(`agent-token-${name}`),
    })),
  );
  const tokenName = selectAgentTokenName(authorizationHeader ?? '', configured);
  if (tokenName === null) throw new TalosError('invalid-agent-token');
  return tokenName;
}

export async function recordAgentChanges(
  request: ChangeRequest,
  tokenName: AgentTokenName,
): Promise<Awaited<ReturnType<typeof applyChanges>>> {
  const caller: ChangeCaller = { tokenName, now: new Date() };
  return await applyChanges(request, caller);
}

export async function recordAssistantChanges(
  request: ChangeRequest,
  now: Date,
): Promise<Awaited<ReturnType<typeof applyChanges>>> {
  return await applyChanges(request, { tokenName: ASSISTANT_TOKEN_NAME, now });
}

interface AppliedOperation {
  readonly id?: string;
  readonly status: OperationStatus;
}

async function applyAssistantOperation(
  operation: ChangeOperation,
  now: Date,
): Promise<AppliedOperation> {
  const response = await applyChanges(
    {
      idempotencyKey: `${ASSISTANT_IDEMPOTENCY_PREFIX}${randomUUID()}`,
      actor: ASSISTANT_ACTOR,
      operations: [operation],
    },
    { tokenName: ASSISTANT_TOKEN_NAME, now },
  );
  const [result] = response.results;
  if (result === undefined) throw new Error(`${operation.op} answered no result`);
  return { ...(result.id === undefined ? {} : { id: result.id }), status: result.status };
}

export async function addAssistantTodo(todo: VoiceTodo, now: Date): Promise<AppliedOperation> {
  return await applyAssistantOperation(buildTodoOperation(todo), now);
}

export async function completeAssistantTodo(id: string, now: Date): Promise<AppliedOperation> {
  return await applyAssistantOperation(buildCompleteTodoOperation(id), now);
}

export async function addAssistantFriction(friction: Friction, now: Date) {
  const operation = buildFrictionOperation(formatParisDate(now), friction);
  const { status } = await applyAssistantOperation(operation, now);
  return { status, line: operation.line };
}

export async function addAssistantJournalEntry(entry: VoiceJournalEntry, now: Date) {
  const operation = buildJournalOperation(formatParisDate(now), entry);
  const { status } = await applyAssistantOperation(operation, now);
  return { slug: operation.slug, status };
}

export async function addAssistantDraft(draft: VoiceDraft, now: Date) {
  const suffix = randomUUID().slice(0, DRAFT_SUFFIX_LENGTH);
  const operation = buildDraftOperation(formatParisDate(now), suffix, draft);
  const { status } = await applyAssistantOperation(operation, now);
  return { slug: operation.slug, status };
}

export async function readFrictionLog(): Promise<{ content: string }> {
  return { content: (await findMemoryDocumentContent(FRICTION_LOG_SLUG)) ?? '' };
}

export async function readAgentContext(budgetBytes: number): Promise<{ markdown: string }> {
  return { markdown: await composeMemoryContext(budgetBytes, new Date()) };
}

export async function lintAgentMemory() {
  return { issues: await lintMemory(new Date()) };
}

export async function exportAgentMemory() {
  return await exportMemory(new Date());
}

export async function searchAgentMemory(query: string, limit: number) {
  return { items: await searchMemory(query, limit) };
}

export async function readAgentPath(from: string, target: string, date: string | undefined) {
  return { path: await readPath(from, target, date ?? null) };
}

export async function readAgentNeighbours(slug: string, date: string | undefined, depth: number) {
  return await readNeighbours(slug, date ?? null, depth);
}

export {
  listSkills,
  readActivation,
  readContextSection,
  readMemoryDocument,
  readMemoryPage,
  readMemoryState,
  readMemoryStatus,
  readSkill,
  runMemoryQuery,
};

export { CONTEXT_SECTION_TOOL, DOCUMENT_TOOL, SKILLS_TOOL } from '../memory/activation.core';

export {
  ADDITIVE_WRITE_TOOL,
  defineTool,
  READ_ONLY_TOOL,
  type ToolDefinition,
} from '../mcp/mcp.service';
