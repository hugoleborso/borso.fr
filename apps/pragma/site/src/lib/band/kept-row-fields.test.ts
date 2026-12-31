import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { FIELDS_ADDED_SINCE_KEPT } from './band-lists.core';
import type { BandRow } from './band-lists.setup';

const FIELDS_HELD_BEFORE_ANY_FILL = {
  sessions: [
    'capacity: null',
    'capacity: number',
    'date: string',
    'friendsCountPerMember: boolean',
    'friendsCountPerMember: list',
    'friendsCountPerMember: null',
    'friendsCountPerMember: number',
    'friendsCountPerMember: record',
    'friendsCountPerMember: string',
    'id: string',
    'kind: string',
    'preparedConcertId: null',
    'preparedConcertId: string',
    'venue: null',
    'venue: string',
  ],
  setlists: [
    'id: string',
    'kind: string',
    'name: string',
    'sessionIds: list',
    'sessionPlaces.position: number',
    'sessionPlaces.sessionId: string',
    'sessionPlaces: list',
    'songCount: number',
    'songIds: list',
    'status: string',
    'targetSongCount: null',
    'targetSongCount: number',
  ],
  setlistEntries: [
    'capo: null',
    'capo: number',
    'energy: null',
    'energy: number',
    'id: string',
    'keyOverride: null',
    'keyOverride: string',
    'lineupOverride: null',
    'lineupOverride: record',
    'notes: string',
    'position: number',
    'setlistId: string',
    'songId: string',
  ],
  setlistBreaks: [
    'id: string',
    'label: string',
    'position: number',
    'setlistId: string',
    'songsBefore: number',
  ],
  setlistVotes: [
    'memberId: string',
    'points: number',
    'setlistId: string',
    'songId: string',
    'updatedAt: string',
  ],
  songs: [
    'album: null',
    'album: string',
    'artist: string',
    'baseEnergy: null',
    'baseEnergy: number',
    'charts.instrumentIds: list',
    'charts.kind: string',
    'charts.label: null',
    'charts.label: string',
    'charts.s3Key: string',
    'charts.text: string',
    'charts: list',
    'createdAt: string',
    'deezerAlbumId: null',
    'deezerAlbumId: string',
    'deezerTrackId: null',
    'deezerTrackId: string',
    'defaultLineup: record',
    'durationSeconds: null',
    'durationSeconds: number',
    'gimmickNotes: string',
    'id: string',
    'isrcs: list',
    'links.comment: string',
    'links.provider: string',
    'links.url: string',
    'links: list',
    'notes: string',
    'origin: string',
    'spotifyCheckedAt: null',
    'spotifyCheckedAt: string',
    'spotifyTrackId: null',
    'spotifyTrackId: string',
    'status: string',
    'structureNotes: string',
    'tags: list',
    'title: string',
    'tonalityEnd: null',
    'tonalityEnd: string',
    'tonalityStart: null',
    'tonalityStart: string',
  ],
  transitionNotes: ['comment: string', 'songAId: string', 'songBId: string', 'updatedAt: string'],
  members: [
    'avatarS3Key: null',
    'avatarS3Key: string',
    'color: string',
    'email: null',
    'email: string',
    'firstName: string',
    'id: string',
    'phone: null',
    'phone: string',
  ],
  memberInstruments: ['instrumentId: string', 'memberId: string'],
  instruments: [
    'family: string',
    'icon: string',
    'id: string',
    'name: string',
    'players.memberId: string',
    'players: list',
    'position: number',
  ],
  masteryDefaults: ['instrumentId: string', 'memberId: string', 'score: number'],
  masteryOverrides: ['instrumentId: string', 'memberId: string', 'score: number', 'songId: string'],
  masteryChanges: [
    'changedAt: string',
    'instrumentId: string',
    'memberId: string',
    'score: number',
    'songId: string',
  ],
  gearItems: [
    'id: string',
    'isInstalled: boolean',
    'label: string',
    'memberId: null',
    'memberId: string',
    'model: null',
    'model: string',
    'note: null',
    'note: string',
    'placement: null',
    'placement: string',
    'position: number',
    'sessionId: string',
    'stageObject: null',
    'stageObject: string',
    'status: string',
  ],
  tasks: [
    'assigneeId: null',
    'assigneeId: string',
    'dueDate: null',
    'dueDate: string',
    'id: string',
    'notes: string',
    'sessionId: null',
    'sessionId: string',
    'songId: null',
    'songId: string',
    'status: string',
    'title: string',
  ],
  compositions: [
    'createdAt: string',
    'id: string',
    'songId: null',
    'songId: string',
    'title: string',
  ],
  sketchLanes: ['compositionId: string', 'id: string', 'name: string', 'position: number'],
  sketchClips: ['id: string', 'inspirationId: string', 'laneId: string', 'offsetSeconds: number'],
  inspirations: [
    'artist: string',
    'authorMemberId: null',
    'authorMemberId: string',
    'authorName: null',
    'authorName: string',
    'createdAt: string',
    'deezerAlbumId: null',
    'deezerAlbumId: string',
    'deezerTrackId: null',
    'deezerTrackId: string',
    'endSeconds: number',
    'id: string',
    'note: string',
    'sketchCount: number',
    'startSeconds: number',
    'title: string',
    'youtubeVideoId: string',
  ],
  improvements: [
    'authorMemberId: string',
    'createdAt: string',
    'details: string',
    'id: string',
    'kind: string',
    'status: string',
    'title: string',
    'voteCount: number',
    'votedByViewer: boolean',
  ],
  bars: [
    'availableSupport: list',
    'capacity: null',
    'capacity: number',
    'city: null',
    'city: string',
    'concertMood: null',
    'concertMood: string',
    'contactEmail: null',
    'contactEmail: string',
    'contactName: null',
    'contactName: string',
    'contactPhone: null',
    'contactPhone: string',
    'id: string',
    'name: string',
    'notes: string',
    'ownerMemberId: null',
    'ownerMemberId: string',
    'status: string',
  ],
  bandLinks: ['createdAt: string', 'id: string', 'label: string', 'url: string'],
  takes: [
    'authorName: null',
    'authorName: string',
    'commentCount: number',
    'contentType: string',
    'createdAt: string',
    'durationSeconds: number',
    'id: string',
    'memberId: string',
    'objectKey: string',
    'recordedAt: string',
    'sessionId: null',
    'sessionId: string',
    'songId: string',
  ],
  takeComments: [
    'atSeconds: null',
    'atSeconds: number',
    'authorName: null',
    'authorName: string',
    'body: string',
    'createdAt: string',
    'id: string',
    'memberId: string',
    'takeId: string',
  ],
  announcements: [
    'message: null',
    'message: string',
    'posterUrl: null',
    'posterUrl: string',
    'prizeIcon: string',
    'prizeLabel: null',
    'prizeLabel: string',
    'sessionId: string',
  ],
  registrations: [
    'comingFor.firstName: string',
    'comingFor.id: string',
    'comingFor: null',
    'comingFor: record',
    'drawnAt: null',
    'drawnAt: string',
    'email: string',
    'firstName: string',
    'id: string',
    'registeredAt: string',
    'wishedSong.artist: string',
    'wishedSong.id: string',
    'wishedSong.title: string',
    'wishedSong: null',
    'wishedSong: record',
  ],
  fanWishes: ['songId: string'],
  outreachTemplate: ['body: null', 'body: string'],
  me: [
    'calendarFeeds.id: string',
    'calendarFeeds.name: null',
    'calendarFeeds.name: string',
    'calendarFeeds: list',
    'color: string',
    'email: null',
    'email: string',
    'firstName: string',
    'memberId: string',
    'phone: null',
    'phone: string',
    'username: string',
  ],
  streaks: [
    'band.days: number',
    'band.isTodayCounted: boolean',
    'band: record',
    'members.color: string',
    'members.firstName: string',
    'members.flame.days: number',
    'members.flame.isTodayCounted: boolean',
    'members.flame.jokersLeftThisWeek: number',
    'members.flame.week.day: string',
    'members.flame.week.isSessionDay: boolean',
    'members.flame.week.state: string',
    'members.flame.week: list',
    'members.flame: record',
    'members.memberId: string',
    'members: list',
    'mine.days: number',
    'mine.isTodayCounted: boolean',
    'mine.jokersLeftThisWeek: number',
    'mine.week.day: string',
    'mine.week.isSessionDay: boolean',
    'mine.week.state: string',
    'mine.week: list',
    'mine: record',
    'today: string',
  ],
  studies: [
    'queue.instrumentId: string',
    'queue.isReady: boolean',
    'queue.isReady: null',
    'queue.score: null',
    'queue.score: number',
    'queue.songId: string',
    'queue.title: string',
    'queue: list',
    'readiness.concertId: string',
    'readiness.date: string',
    'readiness.songs.isReady: boolean',
    'readiness.songs.songId: string',
    'readiness.songs.title: string',
    'readiness.songs: list',
    'readiness.venue: null',
    'readiness.venue: string',
    'readiness: null',
    'readiness: record',
    'today: string',
  ],
  notificationPreferences: ['category: string', 'enabled: boolean'],
  assistantGrants: [
    'clientName: string',
    'createdAt: string',
    'id: string',
    'lastUsedAt: null',
    'lastUsedAt: string',
  ],
  spotifyConnection: [
    'accountId: null',
    'accountId: string',
    'accountName: null',
    'accountName: string',
    'status: string',
  ],
} as const satisfies Record<BandCollectionName, readonly string[]>;

const MAX_DEPTH = 9;

type KindOf<Value> = Value extends string
  ? 'string'
  : Value extends number
    ? 'number'
    : Value extends boolean
      ? 'boolean'
      : Value extends null
        ? 'null'
        : Value extends readonly unknown[]
          ? 'list'
          : 'record';

type FieldPath<
  Value,
  Depth extends readonly unknown[] = [],
> = Depth['length'] extends typeof MAX_DEPTH
  ? never
  : Value extends readonly (infer Item)[]
    ? FieldPath<Item, [...Depth, Item]>
    : Value extends object
      ? {
          [Field in keyof Value & string]-?: string extends Field
            ? never
            : Partial<Pick<Value, Field>> extends Pick<Value, Field>
              ? never
              : | `${Field}: ${KindOf<Value[Field]>}`
                | `${Field}.${FieldPath<Value[Field], [...Depth, Field]>}`;
        }[keyof Value & string]
      : never;

type Fills = typeof FIELDS_ADDED_SINCE_KEPT;
type FilledField<Name> = Name extends keyof Fills ? keyof ReturnType<Fills[Name]> & string : never;
type FieldsNoFillGives = {
  [Name in BandCollectionName]: Exclude<
    FieldPath<BandRow<Name>>,
    `${FilledField<Name>}: ${string}` | `${FilledField<Name>}.${string}`
  >;
};
type FieldsHeldBeforeAnyFill = {
  [Name in BandCollectionName]: (typeof FIELDS_HELD_BEFORE_ANY_FILL)[Name][number];
};

// @FollowsBlueprint test-pure-unit
describe('FIELDS_ADDED_SINCE_KEPT', () => {
  it('gives a row kept before it each required field its list gained or changed the kind of, since such a row comes back from the kept lists, a waiting change or a refused one without that field', () => {
    expect(Object.keys(FIELDS_HELD_BEFORE_ANY_FILL)).toEqual([...BAND_COLLECTION_NAMES]);
    expectTypeOf<FieldsNoFillGives>().toEqualTypeOf<FieldsHeldBeforeAnyFill>();
  });

  it('fills a field with a value its row accepts', () => {
    expect(
      FIELDS_ADDED_SINCE_KEPT satisfies { [Name in keyof Fills]: () => Partial<BandRow<Name>> },
    ).toBeDefined();
  });
});
