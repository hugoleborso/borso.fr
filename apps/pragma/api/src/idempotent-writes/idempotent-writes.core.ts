import { isKeptWrite } from '@domain/kept-write.core';

export interface WriteOwner {
  readonly memberId: string | null;
  readonly visitorFingerprint: string | null;
}

export interface WriteClaim extends WriteOwner {
  readonly key: string;
  readonly requestFingerprint: string;
  readonly createdAt: Date;
}

export interface WriteAnswer {
  readonly status: number;
  readonly contentType: string | null;
  readonly body: string | null;
}

export interface StoredWrite extends WriteClaim {
  readonly status: number | null;
  readonly contentType: string | null;
  readonly body: string | null;
}

export type StoredWriteVerdict =
  | { readonly kind: 'answered'; readonly answer: WriteAnswer }
  | { readonly kind: 'abandoned' }
  | { readonly kind: 'in-progress' }
  | { readonly kind: 'key-reused' };

const MILLISECONDS_PER_SECOND = 1_000;
const MILLISECONDS_PER_DAY = 86_400_000;
const LINE_SEPARATOR = '\n';

export const ABANDONED_CLAIM_SECONDS = 30;
export const KEPT_ANSWER_DAYS = 30;

function isSameWrite(stored: WriteClaim, claim: WriteClaim): boolean {
  return (
    stored.memberId === claim.memberId &&
    stored.visitorFingerprint === claim.visitorFingerprint &&
    stored.requestFingerprint === claim.requestFingerprint
  );
}

// @FollowsBlueprint core-decision
export function judgeStoredWrite(stored: StoredWrite, claim: WriteClaim): StoredWriteVerdict {
  if (!isSameWrite(stored, claim)) return { kind: 'key-reused' };
  if (stored.status !== null) {
    const { status, contentType, body } = stored;
    return { kind: 'answered', answer: { status, contentType, body } };
  }
  const claimAge = claim.createdAt.getTime() - stored.createdAt.getTime();
  const isAbandoned = claimAge >= ABANDONED_CLAIM_SECONDS * MILLISECONDS_PER_SECOND;
  return { kind: isAbandoned ? 'abandoned' : 'in-progress' };
}

const SESSION_REQUIRED = 401;
const REQUEST_TIMEOUT = 408;
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR_FLOOR = 500;

const PASSING_REFUSALS: ReadonlySet<number> = new Set([
  SESSION_REQUIRED,
  REQUEST_TIMEOUT,
  TOO_MANY_REQUESTS,
]);

export function isFinalAnswer(status: number): boolean {
  return status < SERVER_ERROR_FLOOR && !PASSING_REFUSALS.has(status);
}

export function describeRequest(request: {
  readonly method: string;
  readonly target: string;
  readonly body: string;
}): string {
  return [request.method, request.target, request.body].join(LINE_SEPARATOR);
}

export function selectSentKey(request: {
  readonly key: string | undefined;
  readonly method: string;
  readonly path: string;
}): string | null {
  if (request.key === undefined) return null;
  return isKeptWrite(request.method, request.path) ? request.key : null;
}

const WHOLE_NUMBER = /^\d{1,15}$/;

function readWholeNumber(header: string | undefined): number | undefined {
  return header !== undefined && WHOLE_NUMBER.test(header) ? Number(header) : undefined;
}

// @FollowsBlueprint core-projection
export function describeWait(sent: {
  readonly waitedMilliseconds: string | undefined;
  readonly tries: string | undefined;
}) {
  return {
    'kept_write.waited_ms': readWholeNumber(sent.waitedMilliseconds),
    'kept_write.tries': readWholeNumber(sent.tries),
  };
}

export function describeVisitor(tokens: readonly (string | undefined)[]): string | null {
  const isAnonymous = tokens.every((token) => token === undefined || token.length === 0);
  return isAnonymous ? null : JSON.stringify(tokens);
}

export function selectOldestKeptMoment(now: Date): Date {
  return new Date(now.getTime() - KEPT_ANSWER_DAYS * MILLISECONDS_PER_DAY);
}
