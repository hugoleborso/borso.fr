const MCP_RUN_STATE_PREFIX = 'mcp-runs.';
const RUNNING_STATUS = 'running';
export const MAXIMUM_SUBJECT_LENGTH = 200;

export interface StoredRun {
  readonly sessionUrl: string | null;
  readonly firedAt: Date;
}

export interface FollowedClaudeCodeSession {
  readonly sessionUrl: string | null;
  readonly firedAt: string;
  readonly [field: string]: unknown;
}

// @FollowsBlueprint core-decision
export function buildMcpRunFireText(id: string, instruction: string): string {
  return `[mcp-run ${id}] ${instruction}`;
}

export function cutRunSubject(fireText: string): string {
  return fireText.slice(0, MAXIMUM_SUBJECT_LENGTH);
}

export function selectMcpRunStateKey(id: string): string {
  return `${MCP_RUN_STATE_PREFIX}${id}`;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export interface ReportedState {
  readonly value: unknown;
}

function readReportedFields(reported: ReportedState | null): Readonly<Record<string, unknown>> {
  if (reported === null) return { status: RUNNING_STATUS };
  return isRecord(reported.value) ? reported.value : { value: reported.value };
}

export function composeFollowedSession(
  run: StoredRun,
  reported: ReportedState | null,
): FollowedClaudeCodeSession {
  return {
    ...readReportedFields(reported),
    sessionUrl: run.sessionUrl,
    firedAt: run.firedAt.toISOString(),
  };
}
