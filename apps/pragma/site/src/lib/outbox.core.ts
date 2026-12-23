import { isKeptWrite } from '@domain/kept-write.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { z } from 'zod';

const storedChangeSchema = z.object({
  key: z.string().min(1),
  memberId: z.string().min(1),
  root: z.string(),
  sequence: z.number(),
  method: z.string(),
  path: z.string(),
  body: z.string().nullable(),
  headers: z.record(z.string(), z.string()),
  madeAt: z.number(),
  state: z.enum(['waiting', 'refused']),
  canSendAgain: z.boolean().default(false),
});

export type KeptChange = Readonly<z.infer<typeof storedChangeSchema>>;

export type ChangeRequest = Pick<KeptChange, 'root' | 'method' | 'path' | 'body' | 'headers'>;

const HOUR_IN_MILLISECONDS = 3_600_000;
const DAY_IN_MILLISECONDS = 24 * HOUR_IN_MILLISECONDS;
const LONGEST_WAIT_IN_DAYS = 14;
const LONGEST_WAIT_MS = LONGEST_WAIT_IN_DAYS * DAY_IN_MILLISECONDS;

const LATE_AFTER_MS = 2_000;
const TIMER_IMPRECISION_MS = 100;

export const LATE_CHECK_AFTER_MS = LATE_AFTER_MS + TIMER_IMPRECISION_MS;

const ROOT_SEGMENT = 2;
const PATH_SEPARATOR = '/';
const QUERY_START = '?';
const CREATE_METHOD = 'POST';
const DELETE_METHOD = 'DELETE';
const NOT_FOUND_STATUS = 404;
const STORABLE_HEADERS: ReadonlySet<string> = new Set([
  'content-type',
  PRAGMA_REQUEST_HEADERS.realtimeClient,
]);
const FIRST_SERVER_ERROR_STATUS = 500;
const FIRST_REFUSED_STATUS = 400;
const MOST_SERVER_FAILURES = 5;
const TRANSIENT_STATUS = {
  requestTimeout: 408,
  tooManyRequests: 429,
  serverError: 500,
  badGateway: 502,
  unavailable: 503,
  gatewayTimeout: 504,
} as const;
const TRANSIENT_STATUSES: ReadonlySet<number> = new Set(Object.values(TRANSIENT_STATUS));

function readPathname(path: string): string {
  return String(path.split(QUERY_START)[0]);
}

export function readApiRoot(path: string): string {
  return readPathname(path).split(PATH_SEPARATOR)[ROOT_SEGMENT] ?? '';
}

// @FollowsBlueprint core-parse-untrusted
export function readStoredChanges(records: readonly unknown[]): KeptChange[] {
  return records.flatMap((record) => {
    const change = storedChangeSchema.safeParse(record);
    return change.success ? [change.data] : [];
  });
}

// @FollowsBlueprint core-decision
export function toChangeRequest(
  url: unknown,
  init: RequestInit | undefined,
  apiBase: string,
): ChangeRequest | null {
  if (init === undefined || typeof url !== 'string') return null;
  if (!url.startsWith(`${apiBase}${PATH_SEPARATOR}`)) return null;
  const path = url.slice(apiBase.length);
  const method = init.method ?? 'GET';
  if (!isKeptWrite(method, readPathname(path))) return null;
  const body = init.body ?? null;
  if (body !== null && typeof body !== 'string') return null;
  const headers = [...new Headers(init.headers)];
  if (!headers.every(([name]) => STORABLE_HEADERS.has(name))) return null;
  return {
    root: readApiRoot(path),
    method: method.toUpperCase(),
    path,
    body,
    headers: Object.fromEntries(headers),
  };
}

export function toRequestInit(change: KeptChange): RequestInit {
  return {
    method: change.method,
    credentials: 'include',
    headers: { ...change.headers, [PRAGMA_REQUEST_HEADERS.idempotencyKey]: change.key },
    body: change.body,
  };
}

export function compareChanges(left: KeptChange, right: KeptChange): number {
  return left.sequence - right.sequence || left.key.localeCompare(right.key);
}

export function mergeChanges(
  stored: readonly KeptChange[],
  own: readonly KeptChange[],
): KeptChange[] {
  const ownKeys = new Set(own.map((change) => change.key));
  return [...stored.filter((change) => !ownKeys.has(change.key)), ...own].toSorted(compareChanges);
}

export function selectWaitingChanges(
  changes: readonly KeptChange[],
  memberId: string | null,
): KeptChange[] {
  return changes.filter((change) => change.state === 'waiting' && change.memberId === memberId);
}

export function hasLaterChange(changes: readonly KeptChange[], change: KeptChange): boolean {
  return changes.some((other) => other.root === change.root && compareChanges(change, other) < 0);
}

function toObject(value: unknown): object {
  return typeof value === 'object' && value !== null ? value : {};
}

function readBody(change: KeptChange): object {
  try {
    return toObject(JSON.parse(String(change.body)));
  } catch {
    return {};
  }
}

function readTextField(body: object, field: string): string | null {
  const value: unknown = Reflect.get(body, field);
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function readCreatedId(change: KeptChange): string | null {
  return change.method === CREATE_METHOD ? readTextField(readBody(change), 'id') : null;
}

function isNaming(change: KeptChange, id: string): boolean {
  return [change.path, change.body].some((text) => text?.includes(id) === true);
}

export type NextChange =
  | { readonly kind: 'none' }
  | { readonly kind: 'blocked' }
  | { readonly kind: 'next'; readonly change: KeptChange };

// @FollowsBlueprint core-decision
export function selectNextChange(waiting: readonly KeptChange[], root: string): NextChange {
  const change = waiting.find((candidate) => candidate.root === root);
  if (change === undefined) return { kind: 'none' };
  const isWaitingForAnotherRow = waiting.slice(0, waiting.indexOf(change)).some((earlier) => {
    const createdId = readCreatedId(earlier);
    return createdId !== null && isNaming(change, createdId);
  });
  return isWaitingForAnotherRow ? { kind: 'blocked' } : { kind: 'next', change };
}

const WRITE_IN_PROGRESS_ERROR = 'write-in-progress';

// @FollowsBlueprint core-decision
export function isWriteInProgress(status: number, body: unknown): boolean {
  return (
    status === TRANSIENT_STATUS.unavailable &&
    readTextField(toObject(body), 'error') === WRITE_IN_PROGRESS_ERROR
  );
}

// @FollowsBlueprint core-decision
export function readFinalAnswer(
  change: KeptChange,
  response: Response,
  isResent: boolean,
): Response {
  const isAlreadyDeleted =
    isResent && change.method === DELETE_METHOD && response.status === NOT_FOUND_STATUS;
  return isAlreadyDeleted ? Response.json({}) : response;
}

export type AttemptVerdict = 'retry' | 'accepted' | 'refused';

// @FollowsBlueprint core-decision
export function judgeAttempt(status: number): AttemptVerdict {
  if (TRANSIENT_STATUSES.has(status)) return 'retry';
  return status < FIRST_REFUSED_STATUS ? 'accepted' : 'refused';
}

export interface JudgedAnswer {
  readonly failures: number;
  readonly hasGivenUp: boolean;
  readonly isSettled: boolean;
}

// @FollowsBlueprint core-decision
export function countServerFailures(status: number, earlierFailures: number): JudgedAnswer {
  const failures = earlierFailures + (status >= FIRST_SERVER_ERROR_STATUS ? 1 : 0);
  const isTransient = judgeAttempt(status) === 'retry';
  const hasGivenUp = isTransient && failures >= MOST_SERVER_FAILURES;
  return { failures, hasGivenUp, isSettled: hasGivenUp || !isTransient };
}

export type Settlement = 'forget' | 'forget-restored' | 'keep-refusal' | 'refuse-restored';

export interface SettledAnswer {
  readonly isRefused: boolean;
  readonly isRestored: boolean;
  readonly hasScreenMovedOn: boolean;
}

// @FollowsBlueprint core-decision
export function selectSettlement(answer: SettledAnswer): Settlement {
  if (answer.isRestored) return answer.isRefused ? 'refuse-restored' : 'forget-restored';
  return answer.isRefused && answer.hasScreenMovedOn ? 'keep-refusal' : 'forget';
}

export function isExpired(change: KeptChange, now: number): boolean {
  return now - change.madeAt > LONGEST_WAIT_MS;
}

export function isOverdue(change: KeptChange, now: number): boolean {
  return now - change.madeAt > DAY_IN_MILLISECONDS;
}

export function isLate(change: KeptChange, now: number): boolean {
  return now - change.madeAt >= LATE_AFTER_MS;
}

const TITLE_FIELDS = ['title', 'name', 'firstName', 'label', 'text', 'body', 'notes'] as const;

export interface RefusedChange {
  readonly key: string;
  readonly root: string;
  readonly title: string | null;
  readonly canSendAgain: boolean;
}

export interface OutboxSnapshot {
  readonly waitingCount: number;
  readonly waitingRoots: readonly string[];
  readonly refused: readonly RefusedChange[];
}

export const EMPTY_OUTBOX: OutboxSnapshot = { waitingCount: 0, waitingRoots: [], refused: [] };

function describeRefusal(change: KeptChange): RefusedChange {
  const body = readBody(change);
  const titles = TITLE_FIELDS.map((field) => readTextField(body, field));
  return {
    key: change.key,
    root: change.root,
    title: titles.find((title) => title !== null) ?? null,
    canSendAgain: change.canSendAgain,
  };
}

export interface OutboxView {
  readonly changes: readonly KeptChange[];
  readonly memberId: string | null;
  readonly isOnline: boolean;
  readonly now: number;
}

// @FollowsBlueprint core-projection
export function summariseOutbox(view: OutboxView): OutboxSnapshot {
  const waiting = selectWaitingChanges(view.changes, view.memberId);
  const refused = view.changes.filter(
    (change) => change.state === 'refused' && change.memberId === view.memberId,
  );
  return {
    waitingCount: waiting.filter((change) => !view.isOnline || isLate(change, view.now)).length,
    waitingRoots: [...new Set(waiting.map((change) => change.root))],
    refused: refused.map(describeRefusal),
  };
}

function selectErrorName(error: unknown): string | null {
  return error instanceof Error || error instanceof DOMException ? error.name : null;
}

export type OutboxAlert =
  | { readonly kind: 'not-kept'; readonly change: KeptChange; readonly error: unknown }
  | { readonly kind: 'refused'; readonly change: KeptChange; readonly status: number | null }
  | { readonly kind: 'overdue'; readonly change: KeptChange };

export interface AlertDescription {
  readonly status: number | null;
  readonly errorName: string | null;
}

export function describeAlert(alert: OutboxAlert): AlertDescription {
  return {
    status: alert.kind === 'refused' ? alert.status : null,
    errorName: selectErrorName(Reflect.get(alert, 'error')),
  };
}
