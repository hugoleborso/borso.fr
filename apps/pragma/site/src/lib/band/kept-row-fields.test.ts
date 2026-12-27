import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { FIELDS_ADDED_SINCE_KEPT } from './band-lists.core';
import type { BandRow } from './band-lists.setup';

const FIELDS_HELD_BEFORE_ANY_FILL = {
  sessions: [
    'capacity',
    'date',
    'friendsCountPerMember',
    'id',
    'kind',
    'preparedConcertId',
    'venue',
  ],
  setlists: [
    'id',
    'kind',
    'name',
    'sessionIds',
    'sessionPlaces',
    'sessionPlaces.position',
    'sessionPlaces.sessionId',
    'songCount',
    'songIds',
    'status',
    'targetSongCount',
  ],
  setlistEntries: [
    'capo',
    'energy',
    'id',
    'keyOverride',
    'lineupOverride',
    'notes',
    'position',
    'setlistId',
    'songId',
  ],
  setlistBreaks: ['id', 'label', 'position', 'setlistId', 'songsBefore'],
  setlistVotes: ['memberId', 'points', 'setlistId', 'songId', 'updatedAt'],
  songs: [
    'album',
    'artist',
    'baseEnergy',
    'charts',
    'charts.instrumentIds',
    'charts.kind',
    'charts.label',
    'charts.s3Key',
    'charts.text',
    'createdAt',
    'deezerAlbumId',
    'deezerTrackId',
    'defaultLineup',
    'durationSeconds',
    'gimmickNotes',
    'id',
    'isrcs',
    'links',
    'links.comment',
    'links.provider',
    'links.url',
    'notes',
    'origin',
    'spotifyCheckedAt',
    'spotifyTrackId',
    'status',
    'structureNotes',
    'tags',
    'title',
    'tonalityEnd',
    'tonalityStart',
  ],
  transitionNotes: ['comment', 'songAId', 'songBId', 'updatedAt'],
  members: ['avatarS3Key', 'color', 'email', 'firstName', 'id', 'phone'],
  memberInstruments: ['instrumentId', 'memberId'],
  instruments: ['family', 'icon', 'id', 'name', 'players', 'players.memberId', 'position'],
  masteryDefaults: ['instrumentId', 'memberId', 'score'],
  masteryOverrides: ['instrumentId', 'memberId', 'score', 'songId'],
  masteryChanges: ['changedAt', 'instrumentId', 'memberId', 'score', 'songId'],
  gearItems: [
    'id',
    'isInstalled',
    'label',
    'memberId',
    'model',
    'note',
    'placement',
    'position',
    'sessionId',
    'stageObject',
    'status',
  ],
  tasks: ['assigneeId', 'dueDate', 'id', 'notes', 'sessionId', 'songId', 'status', 'title'],
  compositions: ['createdAt', 'id', 'songId', 'title'],
  sketchLanes: ['compositionId', 'id', 'name', 'position'],
  sketchClips: ['id', 'inspirationId', 'laneId', 'offsetSeconds'],
  inspirations: [
    'artist',
    'authorMemberId',
    'authorName',
    'createdAt',
    'deezerAlbumId',
    'deezerTrackId',
    'endSeconds',
    'id',
    'note',
    'sketchCount',
    'startSeconds',
    'title',
    'youtubeVideoId',
  ],
  improvements: [
    'authorMemberId',
    'createdAt',
    'details',
    'id',
    'kind',
    'status',
    'title',
    'voteCount',
    'votedByViewer',
  ],
  bars: [
    'availableSupport',
    'capacity',
    'city',
    'concertMood',
    'contactEmail',
    'contactName',
    'contactPhone',
    'id',
    'name',
    'notes',
    'ownerMemberId',
    'status',
  ],
  bandLinks: ['createdAt', 'id', 'label', 'url'],
  takes: [
    'authorName',
    'commentCount',
    'contentType',
    'createdAt',
    'durationSeconds',
    'id',
    'memberId',
    'objectKey',
    'recordedAt',
    'sessionId',
    'songId',
  ],
  takeComments: ['atSeconds', 'authorName', 'body', 'createdAt', 'id', 'memberId', 'takeId'],
  announcements: ['message', 'posterUrl', 'prizeIcon', 'prizeLabel', 'sessionId'],
  registrations: [
    'comingFor',
    'comingFor.firstName',
    'comingFor.id',
    'drawnAt',
    'email',
    'firstName',
    'id',
    'registeredAt',
    'wishedSong',
    'wishedSong.artist',
    'wishedSong.id',
    'wishedSong.title',
  ],
  fanWishes: ['songId'],
  outreachTemplate: ['body'],
  me: [
    'calendarFeeds',
    'calendarFeeds.id',
    'calendarFeeds.name',
    'color',
    'email',
    'firstName',
    'memberId',
    'phone',
    'username',
  ],
  streaks: [
    'band',
    'band.days',
    'band.isTodayCounted',
    'members',
    'members.color',
    'members.firstName',
    'members.flame',
    'members.flame.days',
    'members.flame.isTodayCounted',
    'members.flame.jokersLeftThisWeek',
    'members.flame.week',
    'members.flame.week.day',
    'members.flame.week.isSessionDay',
    'members.flame.week.state',
    'members.memberId',
    'mine',
    'mine.days',
    'mine.isTodayCounted',
    'mine.jokersLeftThisWeek',
    'mine.week',
    'mine.week.day',
    'mine.week.isSessionDay',
    'mine.week.state',
    'today',
  ],
  studies: [
    'queue',
    'queue.instrumentId',
    'queue.isReady',
    'queue.score',
    'queue.songId',
    'queue.title',
    'readiness',
    'readiness.concertId',
    'readiness.date',
    'readiness.songs',
    'readiness.songs.isReady',
    'readiness.songs.songId',
    'readiness.songs.title',
    'readiness.venue',
    'today',
  ],
  notificationPreferences: ['category', 'enabled'],
  assistantGrants: ['clientName', 'createdAt', 'id', 'lastUsedAt'],
  spotifyConnection: ['accountId', 'accountName', 'status'],
} as const satisfies Record<BandCollectionName, readonly string[]>;

const MAX_DEPTH = 9;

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
              : Field | `${Field}.${FieldPath<Value[Field], [...Depth, Field]>}`;
        }[keyof Value & string]
      : never;

type Fills = typeof FIELDS_ADDED_SINCE_KEPT;
type FilledField<Name> = Name extends keyof Fills ? keyof ReturnType<Fills[Name]> & string : never;
type FieldsNoFillGives = {
  [Name in BandCollectionName]: Exclude<
    FieldPath<BandRow<Name>>,
    FilledField<Name> | `${FilledField<Name>}.${string}`
  >;
};
type FieldsHeldBeforeAnyFill = {
  [Name in BandCollectionName]: (typeof FIELDS_HELD_BEFORE_ANY_FILL)[Name][number];
};

// @FollowsBlueprint test-pure-unit
describe('FIELDS_ADDED_SINCE_KEPT', () => {
  it('gives a row kept before it each required field its list gained, since such a row comes back from the kept lists, a waiting change or a refused one without that field', () => {
    expect(Object.keys(FIELDS_HELD_BEFORE_ANY_FILL)).toEqual([...BAND_COLLECTION_NAMES]);
    expectTypeOf<FieldsNoFillGives>().toEqualTypeOf<FieldsHeldBeforeAnyFill>();
  });

  it('fills a field with a value its row accepts', () => {
    expect(
      FIELDS_ADDED_SINCE_KEPT satisfies { [Name in keyof Fills]: () => Partial<BandRow<Name>> },
    ).toBeDefined();
  });
});
