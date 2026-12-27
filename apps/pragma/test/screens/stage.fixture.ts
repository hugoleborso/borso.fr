import {
  type Answer,
  type Api,
  author,
  concertId,
  day,
  LONG_LIST,
  memberId,
  MEMBERS,
  NOTE,
  songId,
  songs,
  times,
  TODAY,
  uuid,
} from './band.fixture';

export const COMPOSITION_ID = '0000006f-0000-4000-8000-000000000001';

const round = {
  openedAt: day(-1),
  closesAt: day(-1),
  remainingSeconds: 0,
  isOpen: false,
  isSettled: true,
  winningSongId: songId(0),
};
export const audience: Answer<Api['audience']['concerts'][':sessionId']['state']['$get']> = {
  state: {
    round: { ...round, id: uuid(10, 0) },
    pool: songs.slice(0, 12).map(({ id, title, artist }) => ({
      songId: id,
      title,
      artist,
      status: 'concert_ready',
      voteCount: 0,
      isSuggestion: false,
    })),
    ownVotes: [],
    ballotCount: 0,
    capacity: 120,
  },
};
export const rounds: Answer<Api['audience']['concerts'][':sessionId']['rounds']['$get']> = {
  rounds: times(12, (index) => ({
    ...round,
    id: uuid(10, index),
    winningSongTitle: 'Slow Burn',
  })),
};
export const freeSlots: Answer<Api['free-slots']['$get']> = {
  slots: times(28, (index) => ({ start: day(index + 0.3), end: day(index + 0.5) })),
  excludedMembers: MEMBERS.map(({ id }) => ({
    memberId: id,
    reason: 'no-calendar' as const,
    calendarName: null,
    calendarPosition: null,
  })),
};
export const bars: Answer<Api['bars']['$get']> = {
  bars: times(48, (index) => ({
    id: uuid(11, index),
    name: `Bar ${String(index + 1)}`,
    status: (['lead', 'contacted'] as const)[index % 2] ?? 'lead',
    notes: NOTE,
    city: 'Paris',
    capacity: 100,
    contactName: 'Camille',
    contactEmail: 'camille@example.com',
    contactPhone: '01 23 45 67 89',
    ownerMemberId: memberId(0),
    concertMood: null,
    availableSupport: [],
  })),
};
export const improvements: Answer<Api['improvements']['$get']> = {
  improvements: times(LONG_LIST, (index) => ({
    id: uuid(12, index),
    title: `Amélioration ${String(index + 1)}`,
    details: NOTE,
    status: 'idea' as const,
    kind: 'idea' as const,
    authorMemberId: memberId(0),
    createdAt: TODAY,
    voteCount: 1,
    votedByViewer: true,
  })),
};
export const inspirations: Answer<Api['inspirations']['$get']> = {
  inspirations: times(LONG_LIST, (index) => ({
    id: uuid(13, index),
    youtubeVideoId: 'dQw4w9WgXcQ',
    title: `Inspiration ${String(index + 1)}`,
    artist: 'Massive Attack',
    deezerTrackId: null,
    deezerAlbumId: null,
    startSeconds: 20,
    endSeconds: 40,
    note: NOTE,
    authorMemberId: memberId(0),
    authorName: 'Hugo',
    createdAt: TODAY,
    sketchCount: 0,
  })),
};
const composition = {
  id: COMPOSITION_ID,
  title: 'Marée haute',
  songId: null,
  createdAt: TODAY,
} as const;
export const compositions: Answer<Api['compositions']['$get']> = { compositions: [composition] };
export const sketch: Answer<Api['sketches'][':compositionId']['$get']> = {
  sketch: {
    composition,
    lanes: times(3, (index) => ({
      id: uuid(14, index),
      compositionId: COMPOSITION_ID,
      name: `Piste ${String(index + 1)}`,
      position: index + 1,
    })),
    clips: times(9, (index) => ({
      id: uuid(15, index),
      laneId: uuid(14, index % 3),
      inspirationId: uuid(13, index),
      offsetSeconds: Math.floor(index / 3) * 25,
    })),
  },
};
export const comments: Answer<Api['takes'][':id']['comments']['$get']> = {
  comments: times(6, (index) => ({
    id: uuid(16, index),
    takeId: uuid(6, 0),
    ...author,
    body: NOTE,
    atSeconds: index * 6,
    createdAt: TODAY,
  })),
};
export const transition = {
  songAId: songId(0),
  songBId: songId(1),
  comment: 'Léa annonce le titre suivant.',
  updatedAt: TODAY,
};
export const transitions: Answer<Api['transition-comments']['$get']> = { comments: [transition] };
export const bandLinks: Answer<Api['band-links']['$get']> = {
  bandLinks: times(LONG_LIST, (index) => ({
    id: uuid(17, index),
    label: `Lien ${String(index + 1)}`,
    url: `https://example.com/${String(index + 1)}`,
    createdAt: TODAY,
  })),
};
export const announcements: Answer<Api['concert-registrations']['announcements']['$get']> = {
  announcements: [
    {
      sessionId: concertId,
      message: 'Portes à 20 h, premier morceau à 20 h 30.',
      posterS3Key: null,
      posterUrl: null,
      prizeLabel: null,
      prizeIcon: 'beer',
    },
  ],
};
export const registrations: Answer<
  Api['concert-registrations']['concerts'][':sessionId']['registrations']['$get']
> = {
  registrations: times(LONG_LIST, (index) => ({
    id: uuid(18, index),
    firstName: `Invité ${String(index + 1)}`,
    email: `guest-${String(index + 1)}@example.com`,
    registeredAt: TODAY,
    drawnAt: null,
    comingFor: null,
    wishedSong: null,
  })),
};
export const preferences: Answer<Api['notifications']['preferences']['$get']> = {
  preferences: (['takes', 'take_comments', 'songs', 'sessions', 'setlists', 'streak'] as const).map(
    (category) => ({ category, enabled: true }),
  ),
};
export const grants: Answer<Api['assistant-grants']['$get']> = {
  grants: [{ id: uuid(19, 0), clientName: 'Claude Code', createdAt: TODAY, lastUsedAt: TODAY }],
};

export const signedDownload: Answer<Api['uploads']['sign-get']['$post']> = {
  getUrl: 'https://files.test/take.webm',
  expiresAt: day(1),
};
