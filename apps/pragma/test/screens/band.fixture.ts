import { CONCERT_CAPACITY_MAX, FRIENDS_PER_MEMBER_MAX } from '@domain/input-limits.core';
import type { InferResponseType } from 'hono/client';
import type { api } from '@site/lib/api.client';

export const VOTED_SETLIST_ID = '0000006c-0000-4000-8000-000000000001';
export type Api = (typeof api)['api'];
export type Answer<Endpoint> = InferResponseType<Endpoint, 200>;
type Songs = Answer<Api['songs']['$get']>;
type Song = Songs['songs'][number];
type Takes = Answer<Api['takes']['$get']>;
type Setlist = Answer<Api['setlists']['$get']>['setlists'][number];
type Session = Answer<Api['sessions']['$get']>['sessions'][number];
type Flame = Answer<Api['streaks']['$get']>['mine'];

export const TODAY = '2026-10-15T10:00:00.000Z';
const DAY_MS = 86_400_000;
export const NOTE = 'Finir sur le refrain, puis reprendre le couplet plus doucement.';
const CHART =
  '{title: Afterglow}\n{key: F}\n{start_of_verse}\n[F]Last call, the [Bb]lights are low\n[C]One more round before we [F]go\n{end_of_verse}\n'.repeat(
    8,
  );
export const LONG_LIST = 24;
export const SONG_COUNT = 30;
export const SET_SONG_COUNT = 6;

export const day = (offset: number): string =>
  new Date(Date.parse(TODAY) + offset * DAY_MS).toISOString();
export const uuid = (family: number, index: number): string =>
  `${String(family).padStart(8, '0')}-0000-4000-8000-${String(index).padStart(12, '0')}`;
export const times = <Item>(count: number, build: (index: number) => Item): Item[] =>
  Array.from({ length: count }, (_, index) => build(index));

export const songId = (index: number): string => uuid(1, index);
export const memberId = (index: number): string => uuid(2, index);
export const instrumentId = (index: number): string => uuid(3, index);
export const SCREEN_IDS = {
  songId: songId(0),
  concertId: uuid(4, 1),
  practiceId: uuid(4, 2),
  setlistId: uuid(5, 1),
} as const;
export const { concertId, practiceId, setlistId } = SCREEN_IDS;
const setSongIds = times(SET_SONG_COUNT, songId);

export const MEMBERS = ['Hugo', 'Léa', 'Marc', 'Inès'].map((firstName, index) => ({
  id: memberId(index),
  firstName,
  color: ['#e0533a', '#2f8f6b', '#3a6ee0', '#b0862a'][index] ?? '#e0533a',
  avatarS3Key: null,
  phone: null,
  email: null,
}));
export const viewer = { memberId: memberId(0), firstName: 'Hugo', color: '#e0533a' };
export const author = { memberId: memberId(0), authorName: 'Hugo' };

export const songs: Song[] = times(SONG_COUNT, (index) => ({
  id: songId(index),
  title: index === 0 ? 'Afterglow' : `Morceau ${String(index)}`,
  artist: 'Nova Reef',
  status: index % 2 === 0 ? 'rehearsed' : 'concert_ready',
  origin: 'cover',
  links: [],
  charts: [{ kind: 'chordpro', text: CHART, instrumentIds: [], label: null }],
  tonalityStart: 'F',
  tonalityEnd: null,
  defaultLineup: { [memberId(0)]: [instrumentId(0)], [memberId(1)]: [instrumentId(1)] },
  baseEnergy: 4,
  deezerTrackId: null,
  deezerAlbumId: null,
  spotifyTrackId: null,
  album: null,
  durationSeconds: 207,
  isrcs: [],
  sourceTracks: [],
  spotifyCheckedAt: null,
  tags: [],
  structureNotes: 'couplet, refrain, pont long, refrain',
  gimmickNotes: 'Fin suspendue, tout le monde s’arrête',
  notes: NOTE,
  createdAt: TODAY,
}));

export const sessions: Session[] = [
  {
    id: concertId,
    kind: 'concert',
    date: day(7),
    preparedConcertId: null,
    venue: 'Le Petit Bain',
    capacity: CONCERT_CAPACITY_MAX,
    friendsCountPerMember: { [memberId(0)]: 12, [memberId(1)]: FRIENDS_PER_MEMBER_MAX },
  },
  ...times(12, (index) => ({
    id: uuid(4, index + 2),
    kind: 'practice' as const,
    date: day(index < 6 ? index : -index),
    preparedConcertId: null,
    venue: null,
    capacity: null,
    friendsCountPerMember: null,
  })),
];

export const setlists: Setlist[] = [
  { id: setlistId, name: 'Set principal', status: 'locked' as const, sessionIds: [concertId] },
  { id: VOTED_SETLIST_ID, name: 'Set à voter', status: 'voting' as const, sessionIds: [] },
  { id: uuid(5, 2), name: 'Répète du jour', status: 'locked' as const, sessionIds: [practiceId] },
].map((setlist) => ({
  ...setlist,
  kind: 'manual',
  spotifyPlaylist: null,
  targetSongCount: null,
  sessionPlaces: setlist.sessionIds.map((sessionId) => ({ sessionId, position: 0 })),
  songCount: SET_SONG_COUNT,
  songIds: setSongIds,
}));

export const flame: Flame = {
  days: 13,
  isTodayCounted: true,
  jokersLeftThisWeek: 3,
  week: times(7, (index) => ({
    day: day(index - 3).slice(0, 10),
    state: index < 4 ? ('active' as const) : ('future' as const),
    isSessionDay: index % 2 === 0,
  })),
};

export const readTakes = (index: number, filter: 'song' | 'session'): Takes => ({
  takes: times(filter === 'song' ? LONG_LIST : LONG_LIST * SET_SONG_COUNT, (take) => ({
    id: uuid(6, take),
    songId: songId(filter === 'song' ? index : take % SET_SONG_COUNT),
    sessionId: practiceId,
    ...author,
    objectKey: `takes/${String(take)}.webm`,
    contentType: 'audio/webm',
    durationSeconds: 61,
    recordedAt: day(-1),
    createdAt: day(-1),
    commentCount: 6,
  })),
});

export const readSongs = (): Songs => ({ songs });
export const readSong = (id: string): Answer<Api['songs'][':id']['$get']> | null => {
  const song = songs.find((candidate) => candidate.id === id);
  return song === undefined ? null : { song };
};
export const readSession = (id: string): Answer<Api['sessions'][':id']['$get']> | null => {
  const session = sessions.find((candidate) => candidate.id === id);
  return session === undefined ? null : { session };
};
export const readSetlist = (id: string): Answer<Api['setlists'][':id']['$get']> | null => {
  const setlist = setlists.find((candidate) => candidate.id === id);
  return setlist === undefined
    ? null
    : {
        setlist: {
          id,
          name: setlist.name,
          kind: 'manual',
          status: setlist.status,
          targetSongCount: null,
          spotifyPlaylist: null,
        },
      };
};
export const readEntries = (id: string): Answer<Api['setlists'][':id']['entries']['$get']> => ({
  entries: setSongIds.map((song, position) => ({
    id: uuid(7, setlists.findIndex((setlist) => setlist.id === id) * SET_SONG_COUNT + position),
    setlistId: id,
    songId: song,
    position,
    lineupOverride: null,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: position === 0 ? 'Ouverture, attendre le signal.' : '',
  })),
});
export const readVotes = (id: string): Answer<Api['setlists'][':id']['votes']['$get']> => ({
  status: id === VOTED_SETLIST_ID ? 'voting' : 'locked',
  targetSongCount: SET_SONG_COUNT,
  budget: { total: 18, spent: 0, remaining: 18 },
  tallies: [],
  lastScoredAt: null,
});
