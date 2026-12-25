import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { selectNextSession } from '@domain/session-schedule.core';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { queryCollectionOptions, type QueryCollectionUtils } from '@tanstack/query-db-collection';
import { type Collection, createCollection } from '@tanstack/react-db';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { ApiError } from '../api.client';
import { BAND_LISTS, type BandList } from './band-lists.setup';
import { bandListKey, type KeptList } from './band-lists.core';
import { type KeptMutation, selectAnsweredFields } from './refused-changes.core';

const NOT_MODIFIED_STATUS = 304;
const REGISTRATIONS_KEY = bandListKey('registrations');
const SESSIONS_KEY = bandListKey('sessions');
const NO_CONCERT = '';

export type BandCollection<Row extends object> = Collection<
  Row,
  string,
  QueryCollectionUtils<Row, string>
>;

interface KeptSession {
  readonly id: string;
  readonly kind: string;
  readonly date: string;
}

function selectNextConcertId(sessions: readonly KeptSession[], now: Date): string | null {
  const concerts = sessions.filter(({ kind }) => kind === CONCERT_KIND);
  return selectNextSession(concerts, now)?.id ?? null;
}

function readKeptSessions(queryClient: QueryClient): readonly KeptSession[] | undefined {
  return queryClient.getQueryData<KeptList<KeptSession>>(SESSIONS_KEY)?.rows;
}

function forgetRegistrationsOfPastConcert(queryClient: QueryClient, now: Date): void {
  const kept = queryClient.getQueryData<KeptList<unknown>>(REGISTRATIONS_KEY);
  if (kept === undefined) return;
  const nextConcertId = selectNextConcertId(readKeptSessions(queryClient) ?? [], now);
  const isStillNext = kept.sessionId === nextConcertId;
  if (isStillNext) return;
  queryClient.removeQueries({ queryKey: REGISTRATIONS_KEY, exact: true });
}

async function whenSessionsAreRead(
  queryClient: QueryClient,
  signal: AbortSignal,
): Promise<readonly KeptSession[]> {
  const known = readKeptSessions(queryClient);
  if (known !== undefined) return known;
  return await new Promise((resolve, reject) => {
    const stopListening = queryClient.getQueryCache().subscribe(() => {
      const sessions = readKeptSessions(queryClient);
      if (sessions === undefined) return;
      stopListening();
      resolve(sessions);
    });
    signal.addEventListener('abort', () => {
      stopListening();
      reject(new DOMException('the band stopped', 'AbortError'));
    });
  });
}

interface ListQuestion<Row extends object> {
  readonly queryClient: QueryClient;
  readonly queryKey: QueryKey;
  readonly list: BandList<Row>;
  readonly concertId: string | null;
}

async function readList<Row extends object>({
  queryClient,
  queryKey,
  list,
  concertId,
}: ListQuestion<Row>): Promise<KeptList<Row>> {
  const readKept = () => queryClient.getQueryData<KeptList<Row>>(queryKey);
  const before = readKept();
  const isSameConcert = (before?.sessionId ?? null) === concertId;
  const etag = isSameConcert ? (before?.etag ?? null) : null;
  const headers = etag === null ? undefined : { [PRAGMA_REQUEST_HEADERS.ifNoneMatch]: etag };
  const reading = await list.read(
    headers === undefined ? {} : { headers },
    concertId ?? NO_CONCERT,
  );
  const now = readKept();
  const hasNoRows = reading.kind === 'no-rows';
  if (hasNoRows) {
    const isUnchanged = reading.status === NOT_MODIFIED_STATUS && now !== undefined;
    if (isUnchanged) return now;
    const label = `${queryKey.join(' ')} ${String(reading.status)}`;
    throw new ApiError(reading.status, label, reading.body);
  }
  const isWrittenMeanwhile = now?.rows !== before?.rows;
  return { etag: isWrittenMeanwhile ? null : reading.etag, rows: reading.rows };
}

export interface BandRows {
  readonly find: (key: string) => object | undefined;
  readonly show: (mutation: KeptMutation) => void;
  readonly confirm: (mutation: KeptMutation, answer: unknown) => Promise<void>;
}

interface Opening {
  readonly queryClient: QueryClient;
  readonly closings: (() => void)[];
  readonly rowsByName: Map<BandCollectionName, BandRows>;
}

// eslint-disable-next-line typescript/no-unnecessary-type-parameters -- a row comes from this collection's own read or change, and nothing at run time tells one row type from another
function isRowOf<Row extends object>(value: object): value is Row {
  return Object.keys(value).length > 0;
}

function forgetEtag(queryClient: QueryClient, queryKey: QueryKey): void {
  const query = queryClient.getQueryCache().find<KeptList<unknown>>({ queryKey, exact: true });
  const kept = query?.state.data;
  if (kept !== undefined) query?.setState({ data: { ...kept, etag: null } });
}

function describeRows<Row extends object>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  list: BandList<Row>,
  collection: BandCollection<Row>,
): BandRows {
  const findKept = (key: string): Row | undefined =>
    queryClient.getQueryData<KeptList<Row>>(queryKey)?.rows.find((row) => list.keyOf(row) === key);
  const write = async ({ type, key, modified, changes }: KeptMutation, answer: unknown) => {
    const kept = findKept(key);
    const isDeletion = type === 'delete';
    if (isDeletion) {
      if (kept !== undefined) await collection.utils.writeDelete(key);
      return;
    }
    const answered = selectAnsweredFields(
      answer,
      modified,
      (candidate) => isRowOf<Row>(candidate) && list.keyOf(candidate) === key,
    );
    const sent = kept === undefined ? modified : { ...kept, ...changes };
    const confirmed: object = { ...sent, ...answered };
    const isRow = isRowOf<Row>(confirmed);
    if (isRow) await collection.utils.writeUpsert(confirmed);
  };
  const show = ({ type, key, modified, changes }: KeptMutation): void => {
    const isShown = collection.has(key);
    const isDeletion = type === 'delete';
    if (isDeletion) {
      if (isShown) collection.delete(key);
      return;
    }
    if (isShown) {
      collection.update(key, (draft) => void Object.assign(draft, changes));
      return;
    }
    const isRow = isRowOf<Row>(modified);
    if (isRow) collection.insert(modified);
  };
  return {
    find: (key) => collection.get(key),
    show,
    confirm: async (mutation, answer) => {
      await write(mutation, answer);
      forgetEtag(queryClient, queryKey);
    },
  };
}

function openCollection<Row extends object>(
  { queryClient, closings, rowsByName }: Opening,
  name: BandCollectionName,
  list: BandList<Row>,
  readRows: (signal: AbortSignal) => Promise<KeptList<Row>>,
): BandCollection<Row> {
  const queryKey = bandListKey(name);
  queryClient.setQueryDefaults(queryKey, { persister: undefined });
  const collection = createCollection(
    queryCollectionOptions({
      id: name,
      queryClient,
      queryKey: [...queryKey],
      queryFn: async ({ signal }): Promise<KeptList<Row>> => await readRows(signal),
      select: (kept: KeptList<Row>) => kept.rows,
      getKey: list.keyOf,
      refetchOnMount: 'always',
      gcTime: Number.POSITIVE_INFINITY,
      meta: { isReadAhead: true },
    }),
  );
  rowsByName.set(name, describeRows(queryClient, queryKey, list, collection));
  const staying = collection.subscribeChanges(() => undefined);
  closings.push(() => {
    staying.unsubscribe();
    void collection.cleanup({ dependents: true }).catch(() => undefined);
  });
  return collection;
}

function openBandCollections(opening: Opening) {
  const { queryClient } = opening;
  const open = <Row extends object>(name: BandCollectionName, list: BandList<Row>) =>
    openCollection(
      opening,
      name,
      list,
      async () =>
        await readList({ queryClient, queryKey: bandListKey(name), list, concertId: null }),
    );
  const openRegistrations = <Row extends object>(list: BandList<Row>) =>
    openCollection(opening, 'registrations', list, async (signal) => {
      const sessions = await whenSessionsAreRead(queryClient, signal);
      const concertId = selectNextConcertId(sessions, new Date());
      if (concertId === null) return { etag: null, rows: [], sessionId: null };
      const question = { queryClient, queryKey: REGISTRATIONS_KEY, list, concertId };
      return { ...(await readList(question)), sessionId: concertId };
    });
  return {
    sessions: open('sessions', BAND_LISTS.sessions),
    setlists: open('setlists', BAND_LISTS.setlists),
    setlistEntries: open('setlistEntries', BAND_LISTS.setlistEntries),
    setlistBreaks: open('setlistBreaks', BAND_LISTS.setlistBreaks),
    setlistVotes: open('setlistVotes', BAND_LISTS.setlistVotes),
    songs: open('songs', BAND_LISTS.songs),
    transitionNotes: open('transitionNotes', BAND_LISTS.transitionNotes),
    members: open('members', BAND_LISTS.members),
    memberInstruments: open('memberInstruments', BAND_LISTS.memberInstruments),
    instruments: open('instruments', BAND_LISTS.instruments),
    masteryDefaults: open('masteryDefaults', BAND_LISTS.masteryDefaults),
    masteryOverrides: open('masteryOverrides', BAND_LISTS.masteryOverrides),
    masteryChanges: open('masteryChanges', BAND_LISTS.masteryChanges),
    gearItems: open('gearItems', BAND_LISTS.gearItems),
    tasks: open('tasks', BAND_LISTS.tasks),
    compositions: open('compositions', BAND_LISTS.compositions),
    sketchLanes: open('sketchLanes', BAND_LISTS.sketchLanes),
    sketchClips: open('sketchClips', BAND_LISTS.sketchClips),
    inspirations: open('inspirations', BAND_LISTS.inspirations),
    improvements: open('improvements', BAND_LISTS.improvements),
    bars: open('bars', BAND_LISTS.bars),
    bandLinks: open('bandLinks', BAND_LISTS.bandLinks),
    takes: open('takes', BAND_LISTS.takes),
    takeComments: open('takeComments', BAND_LISTS.takeComments),
    announcements: open('announcements', BAND_LISTS.announcements),
    registrations: openRegistrations(BAND_LISTS.registrations),
    fanWishes: open('fanWishes', BAND_LISTS.fanWishes),
    outreachTemplate: open('outreachTemplate', BAND_LISTS.outreachTemplate),
    me: open('me', BAND_LISTS.me),
    streaks: open('streaks', BAND_LISTS.streaks),
    studies: open('studies', BAND_LISTS.studies),
    notificationPreferences: open('notificationPreferences', BAND_LISTS.notificationPreferences),
    assistantGrants: open('assistantGrants', BAND_LISTS.assistantGrants),
  } satisfies Record<BandCollectionName, unknown>;
}

export type BandCollections = ReturnType<typeof openBandCollections>;

function readAgainForAnotherConcert(queryClient: QueryClient): void {
  const kept = queryClient.getQueryData<KeptList<unknown>>(REGISTRATIONS_KEY);
  const sessions = readKeptSessions(queryClient);
  if (kept === undefined || sessions === undefined) return;
  const isStillNext = kept.sessionId === selectNextConcertId(sessions, new Date());
  if (isStillNext) return;
  void queryClient.invalidateQueries({ queryKey: REGISTRATIONS_KEY, exact: true });
}

export interface OpenedCollections {
  readonly collections: BandCollections;
  readonly rowsByName: ReadonlyMap<BandCollectionName, BandRows>;
  readonly close: () => void;
}

// @FollowsBlueprint machine-singleton
export function startBandCollections(queryClient: QueryClient): OpenedCollections {
  forgetRegistrationsOfPastConcert(queryClient, new Date());
  const closings: (() => void)[] = [];
  const rowsByName = new Map<BandCollectionName, BandRows>();
  const collections = openBandCollections({ queryClient, closings, rowsByName });
  const following = collections.sessions.subscribeChanges(() =>
    readAgainForAnotherConcert(queryClient),
  );
  return {
    collections,
    rowsByName,
    close: () => {
      following.unsubscribe();
      for (const close of closings) close();
      for (const name of BAND_COLLECTION_NAMES) {
        queryClient.removeQueries({ queryKey: bandListKey(name), exact: true });
      }
    },
  };
}
