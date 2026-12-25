import { isKeptWrite } from '@domain/kept-write.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { z } from 'zod';
import { listTypedNumbers, listTypedTexts, type TypedNumbers } from './typed-texts.core';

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
  serverErrors: z.object({ count: z.number(), since: z.number() }).nullable().default(null),
  isOverdueReported: z.boolean().default(false),
  refusedWith: z.unknown().optional(),
});

export type KeptChange = Readonly<z.infer<typeof storedChangeSchema>>;

export type ChangeRequest = Pick<KeptChange, 'root' | 'method' | 'path' | 'body' | 'headers'>;

interface NewChange extends Pick<KeptChange, 'key' | 'memberId' | 'madeAt'> {
  readonly known: readonly KeptChange[];
  readonly lastSequence: number;
}

// @FollowsBlueprint core-decision
export function buildWaitingChange(
  request: ChangeRequest,
  { known, lastSequence, ...made }: NewChange,
): KeptChange {
  const taken = [lastSequence, ...known.map(({ sequence }) => sequence)];
  return {
    ...request,
    ...made,
    sequence: Math.max(made.madeAt, ...taken.map((sequence) => sequence + 1)),
    state: 'waiting',
    canSendAgain: false,
    serverErrors: null,
    isOverdueReported: false,
  };
}

const MINUTE_IN_MILLISECONDS = 60_000;
const HOUR_IN_MILLISECONDS = 60 * MINUTE_IN_MILLISECONDS;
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
const FIRST_REFUSED_STATUS = 400;
const FEWEST_ERRORS_BEFORE_SETTING_ASIDE = 5;
const SHORTEST_ERROR_SPELL_IN_MINUTES = 10;
const SHORTEST_ERROR_SPELL_MS = SHORTEST_ERROR_SPELL_IN_MINUTES * MINUTE_IN_MILLISECONDS;
const TRANSIENT_STATUS = {
  requestTimeout: 408,
  tooManyRequests: 429,
  serverError: 500,
  badGateway: 502,
  unavailable: 503,
  gatewayTimeout: 504,
} as const;
const TRANSIENT_STATUSES: ReadonlySet<number> = new Set(Object.values(TRANSIENT_STATUS));

export function readPathname(path: string): string {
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

export function selectWaitingChanges(
  changes: readonly KeptChange[],
  memberId: string | null,
): KeptChange[] {
  return changes.filter((change) => change.state === 'waiting' && change.memberId === memberId);
}

function toObject(value: unknown): object {
  return typeof value === 'object' && value !== null ? value : {};
}

export function readBody(change: KeptChange): object {
  try {
    return toObject(JSON.parse(String(change.body)));
  } catch {
    return {};
  }
}

function readTextField(body: object, field: string): string | null {
  const value: unknown = Reflect.get(body, field);
  return typeof value === 'string' ? value : null;
}

export function readCreatedId(change: KeptChange): string | null {
  return change.method === CREATE_METHOD ? readTextField(readBody(change), 'id') : null;
}

export function readFieldNames(change: KeptChange): string[] {
  return Object.keys(readBody(change)).toSorted();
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

const SET_ASIDE_STATUS = TRANSIENT_STATUS.requestTimeout;

export function buildSetAsideAnswer(): Response {
  return Response.json({ error: 'set-aside' }, { status: SET_ASIDE_STATUS });
}

// @FollowsBlueprint core-decision
export function isSetAsideAnswer({ status }: Pick<Response, 'status'>): boolean {
  return status === SET_ASIDE_STATUS;
}

export type AttemptVerdict = 'retry' | 'accepted' | 'refused';

// @FollowsBlueprint core-decision
export function judgeAttempt(status: number): AttemptVerdict {
  if (TRANSIENT_STATUSES.has(status)) return 'retry';
  return status < FIRST_REFUSED_STATUS ? 'accepted' : 'refused';
}

export interface JudgedAttempt {
  readonly change: KeptChange;
  readonly isSetAside: boolean;
}

// @FollowsBlueprint core-decision
export function judgeServerError(change: KeptChange, status: number, now: number): JudgedAttempt {
  if (status !== TRANSIENT_STATUS.serverError) return { change, isSetAside: false };
  const { count, since } = change.serverErrors ?? { count: 0, since: now };
  return {
    change: { ...change, serverErrors: { count: count + 1, since } },
    isSetAside:
      count + 1 >= FEWEST_ERRORS_BEFORE_SETTING_ASIDE && now - since >= SHORTEST_ERROR_SPELL_MS,
  };
}

export interface SettledChange {
  readonly change: KeptChange;
  readonly response: Response;
  readonly isSetAside: boolean;
}

export type Settlement = 'forget' | 'forget-restored' | 'keep-refusal' | 'refuse-restored';

export interface SettledAnswer {
  readonly isRefused: boolean;
  readonly isRestored: boolean;
}

// @FollowsBlueprint core-decision
export function selectSettlement(answer: SettledAnswer): Settlement {
  if (answer.isRestored) return answer.isRefused ? 'refuse-restored' : 'forget-restored';
  return answer.isRefused ? 'keep-refusal' : 'forget';
}

export function isExpired(change: KeptChange, now: number): boolean {
  return now - change.madeAt > LONGEST_WAIT_MS;
}

export function isOverdue(change: KeptChange, now: number): boolean {
  return now - change.madeAt > DAY_IN_MILLISECONDS;
}

export function selectNewlyOverdue(waiting: readonly KeptChange[], now: number): KeptChange[] {
  return waiting.filter((change) => !change.isOverdueReported && isOverdue(change, now));
}

export function isLate(change: KeptChange, now: number): boolean {
  return now - change.madeAt >= LATE_AFTER_MS;
}

export interface RefusedChange {
  readonly key: string;
  readonly root: string;
  readonly createdId?: string | undefined;
  readonly isDeletion: boolean;
  readonly typedTexts: readonly string[];
  readonly typedNumbers: readonly TypedNumbers[];
  readonly refusedWith?: unknown;
  readonly canSendAgain: boolean;
}

export interface OutboxSnapshot {
  readonly waitingCount: number;
  readonly waitingRoots: readonly string[];
  readonly refused: readonly RefusedChange[];
}

export const EMPTY_OUTBOX: OutboxSnapshot = { waitingCount: 0, waitingRoots: [], refused: [] };

function describeRefusal(change: KeptChange): RefusedChange {
  return {
    key: change.key,
    root: change.root,
    createdId: readCreatedId(change) ?? undefined,
    isDeletion: change.method === DELETE_METHOD,
    typedTexts: listTypedTexts(readBody(change)),
    typedNumbers: listTypedNumbers(readBody(change)),
    refusedWith: change.refusedWith,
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

export type AlertCause =
  | { readonly kind: 'not-kept'; readonly change: KeptChange; readonly error: unknown }
  | { readonly kind: 'refused'; readonly change: KeptChange; readonly status: number | null }
  | { readonly kind: 'overdue'; readonly change: KeptChange }
  | { readonly kind: 'not-read'; readonly error: unknown };

const outboxAlertSchema = z.object({
  kind: z.enum(['not-kept', 'refused', 'overdue', 'not-read']),
  key: z.string().nullable(),
  root: z.string().nullable(),
  method: z.string().nullable(),
  status: z.number().nullable(),
  errorName: z.string().nullable(),
});

export type OutboxAlert = Readonly<z.infer<typeof outboxAlertSchema>>;

// @FollowsBlueprint core-parse-untrusted
export function readStoredAlerts(records: readonly unknown[]): OutboxAlert[] {
  return records.flatMap((record) => {
    const alert = outboxAlertSchema.safeParse(record);
    return alert.success ? [alert.data] : [];
  });
}

export function describeAlert(cause: AlertCause): OutboxAlert {
  const change = 'change' in cause ? cause.change : { key: null, root: null, method: null };
  return {
    kind: cause.kind,
    key: change.key,
    root: change.root,
    method: change.method,
    status: cause.kind === 'refused' ? cause.status : null,
    errorName: selectErrorName(Reflect.get(cause, 'error')),
  };
}
