import type { BandCollectionName } from '@domain/read-group.core';
import type { ClientRequestOptions } from 'hono/client';
import { api, readErrorBody } from '../api.client';

export const ONLY_ROW = 'only';
const KEY_SEPARATOR = ':';

interface ListAnswer {
  readonly ok: boolean;
  readonly status: number;
  readonly headers: Headers;
  readonly json: () => Promise<unknown>;
}

type Links<Row> = Partial<Record<keyof Row & string, BandCollectionName>>;

export type ListReading<Row> =
  | { readonly kind: 'rows'; readonly etag: string | null; readonly rows: Row[] }
  | { readonly kind: 'no-rows'; readonly status: number; readonly body: unknown };

export interface BandList<Row extends object> {
  readonly read: (options: ClientRequestOptions, concertId: string) => Promise<ListReading<Row>>;
  readonly keyOf: (row: Row) => string;
  readonly links: Links<Row>;
  readonly nameField: (keyof Row & string) | null;
  readonly namedBy: (keyof Row & string) | null;
}

interface Declaration<Answer extends ListAnswer, Row extends object> {
  readonly ask: (options: ClientRequestOptions, concertId: string) => Promise<Answer>;
  readonly rowsOf: (answer: Answer) => Promise<readonly Row[]>;
  readonly keyOf: (row: Row) => string;
}

interface Description<Row> {
  readonly links?: Links<Row>;
  readonly nameField?: keyof Row & string;
  readonly namedBy?: keyof Row & string;
}

const ETAG_HEADER = 'etag';

type DescribeList<Row extends object> = (description?: Description<Row>) => BandList<Row>;

function declareList<Answer extends ListAnswer, Row extends object>({
  ask,
  rowsOf,
  keyOf,
}: Declaration<Answer, Row>): DescribeList<Row> {
  return ({ links = {}, nameField, namedBy } = {}) => ({
    keyOf,
    links,
    nameField: nameField ?? null,
    namedBy: namedBy ?? null,
    read: async (options, concertId) => {
      const answer = await ask(options, concertId);
      if (!answer.ok) {
        return { kind: 'no-rows', status: answer.status, body: await readErrorBody(answer) };
      }
      return {
        kind: 'rows',
        etag: answer.headers.get(ETAG_HEADER),
        rows: [...(await rowsOf(answer))],
      };
    },
  });
}

export function joinKey(...parts: readonly string[]): string {
  return parts.join(KEY_SEPARATOR);
}

const registrationsApi = api.api['concert-registrations'];

// @FollowsBlueprint core-lookup-table
export const BAND_LISTS = {
  sessions: declareList({
    ask: async (options) => await api.api.sessions.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).sessions,
    keyOf: (row) => row.id,
  })({ links: { preparedConcertId: 'sessions' }, nameField: 'venue' }),
  setlists: declareList({
    ask: async (options) => await api.api.setlists.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).setlists,
    keyOf: (row) => row.id,
  })({ nameField: 'name' }),
  setlistEntries: declareList({
    ask: async (options) => await api.api.setlists.entries.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).entries,
    keyOf: (row) => row.id,
  })({ links: { setlistId: 'setlists', songId: 'songs' }, namedBy: 'songId' }),
  setlistBreaks: declareList({
    ask: async (options) => await api.api.setlists.breaks.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).breaks,
    keyOf: (row) => row.id,
  })({ links: { setlistId: 'setlists' }, nameField: 'label' }),
  setlistVotes: declareList({
    ask: async (options) => await api.api.setlists.votes.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).votes,
    keyOf: (vote) => joinKey(vote.setlistId, vote.memberId, vote.songId),
  })({ links: { setlistId: 'setlists', memberId: 'members', songId: 'songs' }, namedBy: 'songId' }),
  songs: declareList({
    ask: async (options) => await api.api.songs.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).songs,
    keyOf: (row) => row.id,
  })({ nameField: 'title' }),
  transitionNotes: declareList({
    ask: async (options) => await api.api['transition-comments'].$get({}, options),
    rowsOf: async (answer) => (await answer.json()).comments,
    keyOf: (note) => joinKey(note.songAId, note.songBId),
  })({ links: { songAId: 'songs', songBId: 'songs' }, namedBy: 'songAId' }),
  members: declareList({
    ask: async (options) => await api.api.members.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).members,
    keyOf: (row) => row.id,
  })({ nameField: 'firstName' }),
  memberInstruments: declareList({
    ask: async (options) => await api.api.members.instruments.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).memberInstruments,
    keyOf: (played) => joinKey(played.memberId, played.instrumentId),
  })({ links: { memberId: 'members', instrumentId: 'instruments' }, namedBy: 'instrumentId' }),
  instruments: declareList({
    ask: async (options) => await api.api.instruments.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).instruments,
    keyOf: (row) => row.id,
  })({ nameField: 'name' }),
  masteryDefaults: declareList({
    ask: async (options) => await api.api.mastery.defaults.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).defaults,
    keyOf: (score) => joinKey(score.memberId, score.instrumentId),
  })({ links: { memberId: 'members', instrumentId: 'instruments' }, namedBy: 'instrumentId' }),
  masteryOverrides: declareList({
    ask: async (options) => await api.api.mastery.overrides.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).overrides,
    keyOf: (score) => joinKey(score.memberId, score.instrumentId, score.songId),
  })({
    links: { memberId: 'members', instrumentId: 'instruments', songId: 'songs' },
    namedBy: 'songId',
  }),
  masteryChanges: declareList({
    ask: async (options) => await api.api.mastery.history.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).changes,
    keyOf: (change) =>
      joinKey(change.memberId, change.instrumentId, change.songId, change.changedAt),
  })({
    links: { memberId: 'members', instrumentId: 'instruments', songId: 'songs' },
    namedBy: 'songId',
  }),
  gearItems: declareList({
    ask: async (options) => await api.api['gear-items'].$get({}, options),
    rowsOf: async (answer) => (await answer.json()).items,
    keyOf: (row) => row.id,
  })({ links: { sessionId: 'sessions', memberId: 'members' }, nameField: 'label' }),
  tasks: declareList({
    ask: async (options) => await api.api.tasks.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).tasks,
    keyOf: (row) => row.id,
  })({
    links: { assigneeId: 'members', sessionId: 'sessions', songId: 'songs' },
    nameField: 'title',
  }),
  compositions: declareList({
    ask: async (options) => await api.api.compositions.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).compositions,
    keyOf: (row) => row.id,
  })({ links: { songId: 'songs' }, nameField: 'title' }),
  sketchLanes: declareList({
    ask: async (options) => await api.api.sketches.lanes.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).lanes,
    keyOf: (row) => row.id,
  })({ links: { compositionId: 'compositions' }, nameField: 'name' }),
  sketchClips: declareList({
    ask: async (options) => await api.api.sketches.clips.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).clips,
    keyOf: (row) => row.id,
  })({ links: { laneId: 'sketchLanes', inspirationId: 'inspirations' }, namedBy: 'inspirationId' }),
  inspirations: declareList({
    ask: async (options) => await api.api.inspirations.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).inspirations,
    keyOf: (row) => row.id,
  })({ links: { authorMemberId: 'members' }, nameField: 'title' }),
  improvements: declareList({
    ask: async (options) => await api.api.improvements.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).improvements,
    keyOf: (row) => row.id,
  })({ links: { authorMemberId: 'members' }, nameField: 'title' }),
  bars: declareList({
    ask: async (options) => await api.api.bars.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).bars,
    keyOf: (row) => row.id,
  })({ links: { ownerMemberId: 'members' }, nameField: 'name' }),
  bandLinks: declareList({
    ask: async (options) => await api.api['band-links'].$get({}, options),
    rowsOf: async (answer) => (await answer.json()).bandLinks,
    keyOf: (row) => row.id,
  })({ nameField: 'label' }),
  takes: declareList({
    ask: async (options) => await api.api.takes.$get({ query: {} }, options),
    rowsOf: async (answer) => {
      const body = await answer.json();
      return 'takes' in body ? body.takes : [];
    },
    keyOf: (row) => row.id,
  })({ links: { songId: 'songs', sessionId: 'sessions', memberId: 'members' }, namedBy: 'songId' }),
  takeComments: declareList({
    ask: async (options) => await api.api.takes.comments.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).comments,
    keyOf: (row) => row.id,
  })({ links: { takeId: 'takes', memberId: 'members' }, namedBy: 'takeId' }),
  announcements: declareList({
    ask: async (options) => await registrationsApi.announcements.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).announcements,
    keyOf: (announcement) => announcement.sessionId,
  })({ links: { sessionId: 'sessions' }, namedBy: 'sessionId' }),
  registrations: declareList({
    ask: async (options, sessionId) =>
      await registrationsApi.concerts[':sessionId'].registrations.$get(
        { param: { sessionId } },
        options,
      ),
    rowsOf: async (answer) => {
      const body = await answer.json();
      return 'registrations' in body ? body.registrations : [];
    },
    keyOf: (row) => row.id,
  })({ nameField: 'firstName' }),
  fanWishes: declareList({
    ask: async (options) => await registrationsApi['fan-wishes'].$get({}, options),
    rowsOf: async (answer) => (await answer.json()).songIds.map((songId) => ({ songId })),
    keyOf: (wish) => wish.songId,
  })({ links: { songId: 'songs' }, namedBy: 'songId' }),
  outreachTemplate: declareList({
    ask: async (options) => await api.api.outreach.template.$get({}, options),
    rowsOf: async (answer) => [await answer.json()],
    keyOf: () => ONLY_ROW,
  })(),
  me: declareList({
    ask: async (options) => await api.api.me.$get({}, options),
    rowsOf: async (answer) => {
      const body = await answer.json();
      return 'memberId' in body ? [body] : [];
    },
    keyOf: (profile) => profile.memberId,
  })({ nameField: 'firstName' }),
  streaks: declareList({
    ask: async (options) => await api.api.streaks.$get({}, options),
    rowsOf: async (answer) => [await answer.json()],
    keyOf: () => ONLY_ROW,
  })(),
  studies: declareList({
    ask: async (options) => await api.api.studies.overview.$get({}, options),
    rowsOf: async (answer) => [await answer.json()],
    keyOf: () => ONLY_ROW,
  })(),
  notificationPreferences: declareList({
    ask: async (options) => await api.api.notifications.preferences.$get({}, options),
    rowsOf: async (answer) => (await answer.json()).preferences,
    keyOf: (preference) => preference.category,
  })(),
  assistantGrants: declareList({
    ask: async (options) => await api.api['assistant-grants'].$get({}, options),
    rowsOf: async (answer) => (await answer.json()).grants,
    keyOf: (row) => row.id,
  })({ nameField: 'clientName' }),
  spotifyConnection: declareList({
    ask: async (options) => await api.api.spotify.connection.$get({}, options),
    rowsOf: async (answer) => [await answer.json()],
    keyOf: () => ONLY_ROW,
  })(),
};

export type BandRow<Name extends BandCollectionName> =
  (typeof BAND_LISTS)[Name] extends BandList<infer Row> ? Row : never;
