import { randomUUID } from 'node:crypto';
import { TalosError, type TalosErrorCode } from '../helpers/errors/talos-error.types';
import { reportUnhandledError } from '../helpers/observability/error-reporting.adapter';
import { fireRoutine } from '../helpers/routine/routine-fire.adapter';
import type { FireOutcome } from '../helpers/routine/routine-fire.core';
import { findMemoryStateValue } from '../memory/memory-read.service';
import {
  buildMcpRunFireText,
  composeFollowedSession,
  cutRunSubject,
  type FollowedClaudeCodeSession,
  selectMcpRunStateKey,
} from './claude-code-session.core';
import {
  findRoutineRun,
  insertRoutineRun,
  listNewestRoutineRuns,
  type RoutineRunRow,
} from './routine.repository';

const RECENT_ROUTINE_RUN_LIMIT = 20;

type FiredRun = Omit<RoutineRunRow, 'id'>;

async function storeRoutineRun(firedRun: FiredRun): Promise<RoutineRunRow> {
  const run = { id: randomUUID(), ...firedRun };
  await insertRoutineRun(run);
  return run;
}

async function fireAndStoreProposalRun(
  memorySlug: string,
  now: Date,
  choice: string | undefined,
): Promise<void> {
  const outcome = await fireRoutine('proposition', memorySlug, { choice });
  if (outcome.kind !== 'fired') return;
  await storeRoutineRun({
    trigger: 'proposition',
    subject: memorySlug,
    sessionUrl: outcome.sessionUrl,
    firedAt: now,
  });
}

// @FollowsBlueprint service-orchestration
export async function launchProposalRun(
  memorySlug: string,
  now: Date,
  choice?: string,
): Promise<void> {
  await fireAndStoreProposalRun(memorySlug, now, choice).catch(reportUnhandledError);
}

export async function listRoutineRuns(): Promise<RoutineRunRow[]> {
  return await listNewestRoutineRuns(RECENT_ROUTINE_RUN_LIMIT);
}

export interface StartedClaudeCodeSession {
  readonly id: string;
  readonly sessionUrl: string | null;
}

const UNFIRED_RUN_FAILURES = {
  skipped: 'not-configured',
  failed: 'routine-fire-failed',
} as const satisfies Record<Exclude<FireOutcome['kind'], 'fired'>, TalosErrorCode>;

export async function launchMessageRun(
  instruction: string,
  now: Date,
): Promise<StartedClaudeCodeSession> {
  const id = randomUUID();
  const fireText = buildMcpRunFireText(id, instruction);
  const outcome = await fireRoutine('message', fireText);
  if (outcome.kind !== 'fired') throw new TalosError(UNFIRED_RUN_FAILURES[outcome.kind]);
  await insertRoutineRun({
    id,
    trigger: 'message',
    subject: cutRunSubject(fireText),
    sessionUrl: outcome.sessionUrl,
    firedAt: now,
  });
  return { id, sessionUrl: outcome.sessionUrl };
}

export async function followClaudeCodeSession(id: string): Promise<FollowedClaudeCodeSession> {
  const run = await findRoutineRun(id);
  if (run === null) throw new TalosError('routine-run-not-found');
  return composeFollowedSession(run, await findMemoryStateValue(selectMcpRunStateKey(id)));
}

export {
  defineTool,
  DESTRUCTIVE_TOOL,
  READ_ONLY_TOOL,
  type ToolDefinition,
} from '../mcp/mcp.service';
