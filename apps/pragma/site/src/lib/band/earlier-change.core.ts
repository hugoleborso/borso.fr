import { parseStoredList, parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import { z } from 'zod';
import type { ChangedThing, KeptMutation, RefusedChange } from './refused-changes.core';

export const HANDED_OVER = 'handed-over';
export const DELETE_METHOD = 'DELETE';

const CREATE_METHOD = 'POST';
const NOT_SENT_STATUS = 400;
const SET_ASIDE_STATUS = 500;
const PATH_SEPARATOR = '/';
const QUERY_START = '?';
const ROW_PATH = /^\/api\/[^/]+\/([^/]+)$/;
const JSON_TEXT = /"([^"\\]+)"/g;
const ROWS_BEFORE_IT = /"precedingIds":\[[^\]]*\]/u;

const earlierRequestSchema = z.object({
  root: z.string(),
  method: z.string(),
  path: z.string(),
  body: z.string().nullable(),
  headers: z.record(z.string(), z.string()),
});

const earlierChangeSchema = earlierRequestSchema.extend({
  key: z.string().min(1),
  memberId: z.string().min(1),
  sequence: z.number(),
  madeAt: z.number(),
  state: z.enum(['waiting', 'refused']),
  canSendAgain: z.boolean().default(false),
  isOverdueReported: z.boolean().default(false),
  refusedWith: z.unknown().optional(),
});

const bodySchema = z.record(z.string(), z.unknown());

export type EarlierRequest = Readonly<z.infer<typeof earlierRequestSchema>>;
export type EarlierChange = Readonly<z.infer<typeof earlierChangeSchema>>;

export interface KnownChanges {
  readonly left: readonly EarlierChange[];
  readonly doneKeys: ReadonlySet<string>;
}

export interface EarlierOutbox {
  readonly waiting: readonly EarlierChange[];
  readonly refused: readonly EarlierChange[];
  readonly done: readonly EarlierChange[];
}

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function readEarlierNotes(texts: readonly (string | null)[]): EarlierChange[] {
  return texts.flatMap((text) => parseStoredList(text, earlierChangeSchema));
}

export function readEarlierRequest(input: unknown): EarlierRequest {
  return earlierRequestSchema.parse(input);
}

export function selectEarlierRequest(change: EarlierChange): EarlierRequest {
  return earlierRequestSchema.parse(change);
}

export function isMadeBeforeThisOpening(request: string, isAwaitedHere: boolean): boolean {
  return request === HANDED_OVER || !isAwaitedHere;
}

export function isOutboxEmptied(removals: readonly boolean[], storedCount: number): boolean {
  return removals.every(Boolean) && removals.length === storedCount;
}

export function readHandedOver(request: string, input: unknown): EarlierRequest | null {
  return request === HANDED_OVER ? readEarlierRequest(input) : null;
}

function isOvertaken(change: EarlierChange, left: readonly EarlierChange[]): boolean {
  const isWritingOneRow = change.method !== CREATE_METHOD && ROW_PATH.test(change.path);
  if (!isWritingOneRow) return false;
  return left.some(
    (later) =>
      later.memberId === change.memberId &&
      later.path === change.path &&
      later.sequence > change.sequence,
  );
}

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function readEarlierOutbox(
  records: readonly unknown[],
  memberId: string,
  { left, doneKeys }: KnownChanges,
): EarlierOutbox {
  const own = records
    .flatMap((record) => {
      const change = earlierChangeSchema.safeParse(record);
      return change.success && change.data.memberId === memberId ? [change.data] : [];
    })
    .toSorted((first, second) => first.sequence - second.sequence);
  const kept = own.filter(({ key }) => !doneKeys.has(key));
  const overtaken = kept.filter(
    (change) => change.state === 'waiting' && isOvertaken(change, left),
  );
  return {
    waiting: kept.filter((change) => change.state === 'waiting' && !overtaken.includes(change)),
    refused: [
      ...kept.filter(({ state }) => state === 'refused'),
      ...overtaken.map((change) => ({ ...change, canSendAgain: true })),
    ],
    done: own.filter(({ key }) => doneKeys.has(key)),
  };
}

function readPathname(path: string): string {
  return String(path.split(QUERY_START)[0]);
}

// @FollowsBlueprint core-projection
export function listNamedKeys({ path, body }: EarlierRequest): string[] {
  const inPath = readPathname(path).split(PATH_SEPARATOR);
  const inBody = String(body)
    .split(ROWS_BEFORE_IT)
    .flatMap((written) => [...written.matchAll(JSON_TEXT)])
    .map((match) => String(match[1]));
  return [...new Set([...inPath, ...inBody])];
}

export function readEarlierFields({ body }: Pick<EarlierRequest, 'body'>): Record<string, unknown> {
  return parseStoredRecord(body, bodySchema) ?? {};
}

// @FollowsBlueprint core-projection
export function describeEarlierRow(
  { method, path, body }: EarlierRequest,
  [thing]: readonly ChangedThing[],
): KeptMutation[] {
  const isNamedByPath = ROW_PATH.exec(readPathname(path))?.[1] === thing?.key;
  if (thing === undefined || !isNamedByPath || method === CREATE_METHOD) return [];
  const { collection, key } = thing;
  const fields = readEarlierFields({ body });
  const type = method === DELETE_METHOD ? 'delete' : 'update';
  return [{ collection, type, key, original: {}, modified: fields, changes: fields }];
}

// @FollowsBlueprint core-projection
export function toRefusedChange(
  change: EarlierChange,
  things: readonly ChangedThing[],
  now: number,
): RefusedChange {
  const { key, memberId, madeAt, isOverdueReported } = change;
  const input = selectEarlierRequest(change);
  return {
    key,
    memberId,
    request: HANDED_OVER,
    metadata: {
      memberId,
      madeAt,
      serverErrors: 0,
      tries: 0,
      isOverdueReported,
      things: [...things],
      input,
    },
    mutations: describeEarlierRow(input, things),
    status: change.canSendAgain ? SET_ASIDE_STATUS : NOT_SENT_STATUS,
    body: change.refusedWith ?? null,
    refusedAt: now,
  };
}
