import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import type { BandCollectionName } from '@domain/read-group.core';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { z } from 'zod';
import { bandListKey, type KeptList, selectNextConcertId } from './band-lists.core';

type EarlierRead = PersistedClient['clientState']['queries'][number];
type Rows = readonly object[] | null;
type ReadRows = (data: unknown) => Rows;
type ReadRowsOfOwner = (data: unknown, ownerId: string) => Rows;

const ONE_FIELD_LEFT = 1;
const REGISTRATIONS_KEY = ['concert-registrations', 'registrations'] as const;

const earlierReadSchema = z.object({
  queryKey: z.array(z.unknown()),
  state: z.object({ data: z.unknown(), dataUpdatedAt: z.number() }),
});
const earlierCopySchema = z.object({
  buster: z.string(),
  timestamp: z.number(),
  clientState: z.object({ mutations: z.array(z.unknown()), queries: z.array(z.unknown()) }),
});
const rowsSchema = z.array(z.looseObject({}));
const sessionsSchema = z.array(z.object({ id: z.string(), kind: z.string(), date: z.string() }));
const songIdsSchema = z.array(z.string());
const talliesSchema = z.array(
  z.object({ songId: z.string(), pointsByMember: z.record(z.string(), z.number()) }),
);

function isEarlierCopy(value: unknown): value is PersistedClient {
  return earlierCopySchema.safeParse(value).success;
}

function isEarlierRead(read: EarlierRead): boolean {
  return earlierReadSchema.safeParse(read).success;
}

function readField(data: unknown, field: string): unknown {
  return typeof data === 'object' && data !== null ? Reflect.get(data, field) : undefined;
}

function readRows(value: unknown): Rows {
  const rows = rowsSchema.safeParse(value);
  return rows.success ? rows.data : null;
}

function rowsIn(field: string): ReadRows {
  return (data) => readRows(readField(data, field));
}

const readOnlyRow: ReadRows = (data) => readRows([data]);

const readSketch =
  (field: 'lanes' | 'clips'): ReadRows =>
  (data) =>
    readRows(readField(readField(data, 'sketch'), field));

const readFanWishes: ReadRows = (data) => {
  const songIds = songIdsSchema.safeParse(readField(data, 'songIds'));
  return songIds.success ? songIds.data.map((songId) => ({ songId })) : null;
};

const readMemberInstruments: ReadRowsOfOwner = (data, memberId) =>
  readRows(readField(data, 'instruments'))?.map((instrument) => ({
    memberId,
    instrumentId: readField(instrument, 'id'),
  })) ?? null;

const readAnnouncement: ReadRowsOfOwner = (data, sessionId) =>
  readOnlyRow(data)?.map((announcement) => ({ ...announcement, sessionId })) ?? null;

const readVotes: ReadRowsOfOwner = (data, setlistId) => {
  const tallies = talliesSchema.safeParse(readField(data, 'tallies'));
  if (!tallies.success) return null;
  const updatedAt = readField(data, 'lastScoredAt');
  return tallies.data.flatMap(({ songId, pointsByMember }) =>
    Object.entries(pointsByMember).map(([memberId, points]) => ({
      setlistId,
      memberId,
      songId,
      points,
      updatedAt,
    })),
  );
};

interface EarlierList<Read = ReadRows> {
  readonly name: BandCollectionName;
  readonly key: readonly string[];
  readonly rowsOf: Read;
}

// @FollowsBlueprint core-lookup-table
const WHOLE_LISTS: readonly EarlierList[] = [
  { name: 'sessions', key: ['sessions', 'list'], rowsOf: rowsIn('sessions') },
  { name: 'setlists', key: ['setlists', 'list'], rowsOf: rowsIn('setlists') },
  { name: 'songs', key: ['songs', 'list'], rowsOf: rowsIn('songs') },
  { name: 'transitionNotes', key: ['transition-comments', 'list'], rowsOf: rowsIn('comments') },
  { name: 'members', key: ['members', 'list'], rowsOf: rowsIn('members') },
  { name: 'instruments', key: ['instruments', 'list'], rowsOf: rowsIn('instruments') },
  { name: 'masteryDefaults', key: ['mastery', 'defaults'], rowsOf: rowsIn('defaults') },
  { name: 'tasks', key: ['tasks', 'list'], rowsOf: rowsIn('tasks') },
  { name: 'compositions', key: ['compositions', 'list'], rowsOf: rowsIn('compositions') },
  { name: 'inspirations', key: ['inspirations', 'list'], rowsOf: rowsIn('inspirations') },
  { name: 'improvements', key: ['improvements', 'list'], rowsOf: rowsIn('improvements') },
  { name: 'bars', key: ['bars', 'list'], rowsOf: rowsIn('bars') },
  { name: 'bandLinks', key: ['band-links', 'list'], rowsOf: rowsIn('bandLinks') },
  { name: 'fanWishes', key: ['concert-registrations', 'fan-wishes'], rowsOf: readFanWishes },
  { name: 'outreachTemplate', key: ['outreach', 'template'], rowsOf: readOnlyRow },
  { name: 'me', key: ['me', 'profile'], rowsOf: readOnlyRow },
  { name: 'streaks', key: ['streaks'], rowsOf: readOnlyRow },
  { name: 'studies', key: ['studies', 'overview'], rowsOf: readOnlyRow },
  {
    name: 'notificationPreferences',
    key: ['notifications', 'preferences'],
    rowsOf: rowsIn('preferences'),
  },
  { name: 'assistantGrants', key: ['assistant-grants', 'list'], rowsOf: readRows },
  { name: 'spotifyConnection', key: ['spotify', 'connection'], rowsOf: readOnlyRow },
];

// @FollowsBlueprint core-lookup-table
const LISTS_BY_OWNER: readonly EarlierList<ReadRowsOfOwner>[] = [
  { name: 'setlistEntries', key: ['setlists', 'entries'], rowsOf: rowsIn('entries') },
  { name: 'setlistBreaks', key: ['setlists', 'breaks'], rowsOf: rowsIn('breaks') },
  { name: 'setlistVotes', key: ['voting', 'board'], rowsOf: readVotes },
  { name: 'gearItems', key: ['gear-items', 'checklist'], rowsOf: rowsIn('items') },
  { name: 'memberInstruments', key: ['members', 'instruments'], rowsOf: readMemberInstruments },
  { name: 'masteryOverrides', key: ['mastery', 'overrides'], rowsOf: rowsIn('overrides') },
  { name: 'sketchLanes', key: ['sketches'], rowsOf: readSketch('lanes') },
  { name: 'sketchClips', key: ['sketches'], rowsOf: readSketch('clips') },
  { name: 'takes', key: ['takes', 'ofSong'], rowsOf: rowsIn('takes') },
  { name: 'takes', key: ['takes', 'ofSession'], rowsOf: rowsIn('takes') },
  { name: 'takeComments', key: ['takes', 'comments'], rowsOf: rowsIn('comments') },
  {
    name: 'announcements',
    key: ['concert-registrations', 'announcement'],
    rowsOf: readAnnouncement,
  },
];

function isUnder(read: EarlierRead, key: readonly string[], fieldsLeft = 0): boolean {
  return (
    read.queryKey.length === key.length + fieldsLeft &&
    key.every((part, index) => read.queryKey[index] === part)
  );
}

function readOwnerId({ queryKey }: EarlierRead): string {
  return String(queryKey.at(-1));
}

function findData(reads: readonly EarlierRead[], key: readonly string[]): unknown {
  return reads.find((read) => isUnder(read, key))?.state.data;
}

function placeInSessions(reads: readonly EarlierRead[], setlist: object): object {
  const id = readField(setlist, 'id');
  const sessionIds = songIdsSchema.catch([]).parse(readField(setlist, 'sessionIds'));
  const detail = readField(findData(reads, ['setlists', 'detail', String(id)]), 'setlist');
  const sessionPlaces = sessionIds.map((sessionId) => {
    const ofSession = findData(reads, ['setlists', 'bySession', sessionId]);
    // Stryker disable next-line ArrayDeclaration: equivalent mutant, a list that holds no setlist gives the first place too.
    const listed = readRows(readField(ofSession, 'setlists')) ?? [];
    const position = listed.findIndex((candidate) => readField(candidate, 'id') === id);
    return { sessionId, position: Math.max(0, position) };
  });
  const targetSongCount = readField(detail, 'targetSongCount') ?? null;
  return { ...setlist, targetSongCount, sessionPlaces };
}

function withoutRepeatedRows(rows: readonly object[]): object[] {
  const known = new Set<unknown>();
  return rows.filter((row) => {
    const id = readField(row, 'id');
    const isRepeated = id !== undefined && known.has(id);
    known.add(id);
    return !isRepeated;
  });
}

function keepList(
  name: BandCollectionName,
  sources: readonly EarlierRead[],
  list: Omit<KeptList<object>, 'etag'>,
): EarlierRead[] {
  const [first] = sources;
  if (first === undefined) return [];
  const queryKey = bandListKey(name);
  const dataUpdatedAt = Math.min(...sources.map(({ state }) => state.dataUpdatedAt));
  return [
    {
      ...first,
      queryKey,
      queryHash: JSON.stringify(queryKey),
      state: {
        ...first.state,
        data: { etag: null, ...list },
        dataUpdatedAt,
        isInvalidated: true,
      },
    },
  ];
}

function moveWholeList(reads: readonly EarlierRead[], { name, key, rowsOf }: EarlierList) {
  return reads
    .filter((read) => isUnder(read, key))
    .flatMap((source) => {
      const rows = rowsOf(source.state.data);
      if (rows === null) return [];
      const complete =
        name === 'setlists' ? rows.map((setlist) => placeInSessions(reads, setlist)) : [...rows];
      return keepList(name, [source], { rows: complete });
    });
}

function moveListByOwner(reads: readonly EarlierRead[], name: BandCollectionName) {
  const found = LISTS_BY_OWNER.filter((list) => list.name === name).flatMap(({ key, rowsOf }) =>
    reads
      .filter((read) => isUnder(read, key, ONE_FIELD_LEFT))
      .flatMap((read) => {
        const ownerId = readOwnerId(read);
        const rows = rowsOf(read.state.data, ownerId);
        return rows === null ? [] : [{ read, ownerId, rows }];
      }),
  );
  return keepList(
    name,
    found.map(({ read }) => read),
    {
      rows: withoutRepeatedRows(found.flatMap(({ rows }) => rows)),
      onlyOf: found.map(({ ownerId }) => ownerId),
    },
  );
}

function moveRegistrations(reads: readonly EarlierRead[], concertId: string | null) {
  if (concertId === null) return [];
  return reads
    .filter((read) => isUnder(read, [...REGISTRATIONS_KEY, concertId]))
    .flatMap((source) => {
      const rows = readRows(readField(source.state.data, 'registrations'));
      if (rows === null) return [];
      return keepList('registrations', [source], { rows: [...rows], sessionId: concertId });
    });
}

function isOfFriends(read: EarlierRead): boolean {
  return isUnder(read, REGISTRATIONS_KEY, ONE_FIELD_LEFT);
}

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function moveEarlierCopy(text: string | null, now: Date): PersistedClient | null {
  const copy = parseStoredRecord(text, z.custom<PersistedClient>(isEarlierCopy));
  if (copy === null) return null;
  const reads = copy.clientState.queries.filter(isEarlierRead);
  const listedSessions = readField(findData(reads, ['sessions', 'list']), 'sessions');
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, a session of no kind is no concert.
  const sessions = sessionsSchema.catch([]).parse(listedSessions);
  const concertId = selectNextConcertId(sessions, now);
  return {
    ...copy,
    clientState: {
      ...copy.clientState,
      queries: [
        ...reads.filter((read) => !isOfFriends(read)),
        ...WHOLE_LISTS.flatMap((list) => moveWholeList(reads, list)),
        ...[...new Set(LISTS_BY_OWNER.map(({ name }) => name))].flatMap((name) =>
          moveListByOwner(reads, name),
        ),
        ...moveRegistrations(reads, concertId),
      ],
    },
  };
}
