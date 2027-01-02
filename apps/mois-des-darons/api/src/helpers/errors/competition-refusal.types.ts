import type { CompetitionRefusalCode } from '@domain/competition-refusal-codes.types';

export type CompetitionRefusalStatus = 400 | 401 | 403 | 404 | 409 | 429;

const STATUS_BY_CODE: Readonly<Record<CompetitionRefusalCode, CompetitionRefusalStatus>> = {
  'value-out-of-range': 400,
  'session-required': 401,
  'sign-in-refused': 401,
  'too-many-attempts': 429,
  'pseudo-taken': 409,
  'admin-required': 403,
  'competition-not-started': 409,
  'competition-over': 409,
  'goal-locked': 409,
  'task-not-found': 404,
  'task-not-owned': 403,
  'task-title-ambiguous': 409,
  'task-not-adopted': 409,
  'vote-closed': 409,
  'limit-reached': 409,
  'task-limit-changed': 409,
  'success-not-found': 404,
  'success-already-refused': 409,
  'photo-not-found': 404,
  'photo-not-owned': 403,
  'proof-private': 403,
  'member-not-found': 404,
  'own-admin-rights': 409,
  'first-admin-protected': 409,
  'board-not-found': 404,
  'board-published': 409,
  'board-version-decided': 409,
  'authorization-request-invalid': 400,
  'assistant-grant-not-found': 404,
};

// @FollowsBlueprint named-domain-error
export class CompetitionRefusalError extends Error {
  override readonly name = 'CompetitionRefusalError';
  public readonly code: CompetitionRefusalCode;
  public readonly status: CompetitionRefusalStatus;

  constructor(code: CompetitionRefusalCode) {
    super(code);
    this.code = code;
    this.status = STATUS_BY_CODE[code];
  }
}

export function isCompetitionRefusal(candidate: unknown): candidate is CompetitionRefusalError {
  return candidate instanceof CompetitionRefusalError;
}
