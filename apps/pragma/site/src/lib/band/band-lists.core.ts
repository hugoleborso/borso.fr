import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import { selectNextSession } from '@domain/session-schedule.core';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { type QUERY_READ_ROOTS, selectWrittenRootsBehind } from '../queries/query-read-roots.core';
import type { KeptMutation } from './refused-changes.core';

export interface KeptList<Row> {
  readonly etag: string | null;
  readonly rows: Row[];
  readonly sessionId?: string | null;
  readonly onlyOf?: readonly string[];
}

export interface KeptSession {
  readonly id: string;
  readonly kind: string;
  readonly date: string;
}

export const WITH_ROWS_HELD_BEFORE = { includeInitialState: false } as const;

export type BandListKey = readonly [root: string, name: BandCollectionName];

// @FollowsBlueprint core-lookup-table
const QUERY_ROOT_BY_COLLECTION = {
  sessions: 'sessions',
  setlists: 'setlists',
  setlistEntries: 'setlists',
  setlistBreaks: 'setlists',
  setlistVotes: 'setlists',
  songs: 'songs',
  transitionNotes: 'transition-comments',
  members: 'members',
  memberInstruments: 'members',
  instruments: 'instruments',
  masteryDefaults: 'mastery',
  masteryOverrides: 'mastery',
  masteryChanges: 'mastery',
  gearItems: 'gear-items',
  tasks: 'tasks',
  compositions: 'compositions',
  sketchLanes: 'sketches',
  sketchClips: 'sketches',
  inspirations: 'inspirations',
  improvements: 'improvements',
  bars: 'bars',
  bandLinks: 'band-links',
  takes: 'takes',
  takeComments: 'takes',
  announcements: 'concert-registrations',
  registrations: 'concert-registrations',
  fanWishes: 'concert-registrations',
  outreachTemplate: 'outreach',
  me: 'me',
  streaks: 'streaks',
  studies: 'studies',
  notificationPreferences: 'notifications',
  assistantGrants: 'assistant-grants',
  spotifyConnection: 'spotify',
} as const satisfies Readonly<Record<BandCollectionName, keyof typeof QUERY_READ_ROOTS>>;

type AddedFields = () => Readonly<Record<string, unknown>>;

// @FollowsBlueprint core-lookup-table
export const FIELDS_ADDED_SINCE_KEPT = {
  announcements: () => ({ posterS3Key: null }),
  setlists: () => ({ spotifyPlaylist: null }),
  songs: () => ({ sourceTracks: [] }),
} satisfies Partial<Record<BandCollectionName, AddedFields>>;

// @FollowsBlueprint core-projection
export function fillFieldsAddedSince<Row extends object>(collection: string, row: Row): Row {
  const fills: Readonly<Record<string, AddedFields | undefined>> = FIELDS_ADDED_SINCE_KEPT;
  const added = fills[collection]?.() ?? {};
  const isComplete = Object.keys(added).every((field) => Object.hasOwn(row, field));
  return isComplete ? row : { ...added, ...row };
}

export function bandListKey(name: BandCollectionName): BandListKey {
  return [QUERY_ROOT_BY_COLLECTION[name], name];
}

export function selectNextConcertId(sessions: readonly KeptSession[], now: Date): string | null {
  const concerts = sessions.filter(({ kind }) => kind === CONCERT_KIND);
  return selectNextSession(concerts, now)?.id ?? null;
}

interface ReadState {
  readonly fetchStatus: string;
  readonly dataUpdatedAt: number;
}

// @FollowsBlueprint core-decision
export function isReadSince(state: ReadState | undefined, madeAt: number): boolean {
  if (state === undefined) return false;
  return state.fetchStatus !== 'idle' || state.dataUpdatedAt >= madeAt;
}

export function isListRead(
  list: KeptList<unknown> | undefined,
  owners?: string | readonly string[],
): boolean {
  if (list === undefined) return false;
  const { onlyOf, sessionId } = list;
  if (sessionId !== undefined) return owners === sessionId;
  if (onlyOf === undefined) return true;
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a list of known owners never holds the undefined one.
  return owners !== undefined && [owners].flat().every((ownerId) => onlyOf.includes(ownerId));
}

// @FollowsBlueprint core-decision
export function isPartMissing(
  list: KeptList<unknown> | undefined,
  owners?: string | readonly string[],
): boolean {
  return owners !== undefined && list?.onlyOf !== undefined && !isListRead(list, owners);
}

export interface AnsweredFields {
  readonly id: string;
}

export interface BandRows {
  readonly presenceOf: (key: string) => RowPresence;
  readonly find: (key: string) => object | undefined;
  readonly findLeft: (key: string) => object | undefined;
  readonly show: (mutation: KeptMutation) => void;
  readonly confirm: (mutation: KeptMutation, answer: unknown, madeAt: number) => Promise<boolean>;
  readonly keepAnswered: (rows: readonly object[]) => Promise<void>;
  readonly mergeAnswered: (fields: readonly AnsweredFields[]) => Promise<void>;
}

export interface CacheNews {
  readonly type: string;
  readonly query: { readonly queryKey: readonly unknown[] };
  readonly action?: { readonly type: string; readonly manual?: boolean };
}

// @FollowsBlueprint core-decision
export function isBandListRead({ type, query, action }: CacheNews): boolean {
  const isRead = type === 'updated' && action?.type === 'success';
  return isRead && readBandListName(query.queryKey) !== null;
}

// @FollowsBlueprint core-decision
export function selectListAnswered({ type, query, action }: CacheNews): BandCollectionName | null {
  const isAnswer = type === 'updated' && action?.type === 'success' && action.manual !== true;
  return isAnswer ? readBandListName(query.queryKey) : null;
}

export interface ListState {
  readonly status: string;
  readonly isInvalidated: boolean;
}

export function isListInSync(state: ListState | undefined): boolean {
  return state?.status === 'success' && !state.isInvalidated;
}

export interface ListsAfterChange {
  readonly written: string | null;
  readonly upToDate: ReadonlySet<BandCollectionName>;
  readonly inDoubt: ReadonlySet<BandCollectionName>;
}

export type ReadAgain = 'band-list' | 'other-read' | 'none';

// @FollowsBlueprint core-decision
export function judgeReadAgain(
  queryKey: readonly unknown[],
  { written, upToDate, inDoubt }: ListsAfterChange,
): ReadAgain {
  const name = readBandListName(queryKey);
  const isWritten = selectWrittenRootsBehind(queryKey[0]).some((root) => root === written);
  if (name === null) return isWritten ? 'other-read' : 'none';
  const isBehind = inDoubt.has(name) || (isWritten && !upToDate.has(name));
  return isBehind ? 'band-list' : 'none';
}

export type RowPresence = 'held' | 'gone' | 'out-of-view' | 'unknown';

// @FollowsBlueprint core-decision
export function judgePresence(list: KeptList<unknown> | undefined, isHeld: boolean): RowPresence {
  if (list === undefined || list.onlyOf !== undefined) return 'unknown';
  if (isHeld) return 'held';
  return list.sessionId === undefined ? 'gone' : 'out-of-view';
}

export function readBandListName(queryKey: readonly unknown[]): BandCollectionName | null {
  const [root, second] = queryKey;
  const name = BAND_COLLECTION_NAMES.find((known) => known === second);
  return name !== undefined && QUERY_ROOT_BY_COLLECTION[name] === root ? name : null;
}
