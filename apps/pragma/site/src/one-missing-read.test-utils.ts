import appSource from './App.tsx?raw';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function isoIn(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

function idOf(kind: number, row = 1): string {
  return `${String(kind).repeat(8)}-1111-4111-8111-${String(row).padStart(12, '0')}`;
}

const ADA = idOf(1, 1);
const BOB = idOf(1, 2);
const BASS = idOf(2, 1);
const DRUMS = idOf(2, 2);
const NAIMA = idOf(3, 1);
const DREAMS = idOf(3, 2);
const SO_WHAT = idOf(3, 3);
const CONCERT = idOf(4, 1);
const PRACTICE = idOf(4, 2);
const CONCERT_SETLIST = idOf(5, 1);
const PRACTICE_SETLIST = idOf(5, 2);
const COMPOSITION = idOf(6);
const INSPIRATION = idOf(7);
const TAKE = idOf(8);
const LANE = idOf(9);
const TODAY = isoIn(0).slice(0, 10);

const MEMBERS = [
  { id: ADA, firstName: 'Ada', color: '#e0533a', avatarS3Key: null, phone: null, email: null },
  { id: BOB, firstName: 'Bo', color: '#3a9b9b', avatarS3Key: null, phone: null, email: null },
];
const INSTRUMENTS = [
  { id: BASS, name: 'Bass', family: 'harmonic', icon: 'bass', position: 0 },
  { id: DRUMS, name: 'Drums', family: 'percussive', icon: 'drum', position: 1 },
];

function buildSong(id: string, title: string, artist: string, baseEnergy: number) {
  return {
    id,
    title,
    sourceTracks: [],
    artist,
    status: 'rehearsed',
    origin: 'cover',
    links: [],
    charts: [
      { kind: 'chordpro', text: `[Cm]Words of ${artist}`, instrumentIds: [BASS], label: null },
    ],
    tonalityStart: 'Cm',
    tonalityEnd: null,
    defaultLineup: { [ADA]: [BASS], [BOB]: [DRUMS] },
    baseEnergy,
    deezerTrackId: null,
    deezerAlbumId: null,
    spotifyTrackId: null,
    spotifyCheckedAt: null,
    album: null,
    durationSeconds: 200,
    isrcs: [],
    tags: [],
    structureNotes: '',
    gimmickNotes: '',
    notes: '',
    createdAt: isoIn(-9),
  };
}

const SONGS = [
  buildSong(NAIMA, 'Naima', 'Coltrane', 3),
  buildSong(DREAMS, 'Dreams', 'Fleetwood', 9),
  buildSong(SO_WHAT, 'So What', 'Davis', 6),
];
const SESSIONS = [
  {
    id: CONCERT,
    kind: 'concert',
    date: isoIn(7),
    preparedConcertId: null,
    venue: 'Le Petit Bain',
    capacity: 120,
    friendsCountPerMember: {},
  },
  {
    id: PRACTICE,
    kind: 'practice',
    date: isoIn(0),
    preparedConcertId: CONCERT,
    venue: null,
    capacity: null,
    friendsCountPerMember: null,
  },
];

function buildSetlist(id: string, name: string, sessionId: string) {
  return {
    id,
    name,
    kind: 'manual',
    status: 'voting',
    songCount: 3,
    songIds: [NAIMA, DREAMS, SO_WHAT],
    sessionIds: [sessionId],
  };
}

const SETLISTS = [
  buildSetlist(CONCERT_SETLIST, 'Main set', CONCERT),
  buildSetlist(PRACTICE_SETLIST, 'Warm up', PRACTICE),
];

function buildEntries(setlistId: string) {
  return [NAIMA, DREAMS, SO_WHAT].map((songId, position) => ({
    id: `${setlistId.slice(0, -1)}${String(position + 5)}`,
    setlistId,
    songId,
    position,
    lineupOverride: songId === SO_WHAT ? { [ADA]: [DRUMS], [BOB]: [] } : null,
    energy: null,
    keyOverride: null,
    capo: null,
    notes: '',
  }));
}

const BOARD = {
  status: 'voting',
  targetSongCount: 2,
  budget: { total: 10, spent: 4, remaining: 6 },
  tallies: [
    { songId: DREAMS, points: 4, voterCount: 2, pointsByMember: { [ADA]: 3, [BOB]: 1 } },
    { songId: NAIMA, points: 1, voterCount: 1, pointsByMember: { [ADA]: 1 } },
  ],
  lastScoredAt: isoIn(-1),
};
const COMPOSITION_ROW = {
  id: COMPOSITION,
  title: 'Runaway Sun',
  songId: NAIMA,
  createdAt: isoIn(-9),
};
const TAKES = [
  {
    id: TAKE,
    songId: NAIMA,
    sessionId: PRACTICE,
    objectKey: 'takes/1',
    durationSeconds: 12,
    recordedAt: isoIn(-1),
    authorName: 'Bo',
    memberId: BOB,
    contentType: 'audio/mp4',
    createdAt: isoIn(-1),
    commentCount: 1,
  },
];
const FLAME = { days: 5, isTodayCounted: true, jokersLeftThisWeek: 2, week: [] };
const CONCERT_ANNOUNCED = {
  sessionId: CONCERT,
  date: isoIn(7),
  venue: 'Le Petit Bain',
  message: null,
  posterUrl: null,
  prize: null,
  prizeLabel: null,
  prizeIcon: 'gift',
};

const BODY_BY_PATH: Readonly<Record<string, object>> = {
  '/api/instruments': {
    instruments: INSTRUMENTS.map((instrument) => ({
      ...instrument,
      players: [{ memberId: instrument.id === BASS ? ADA : BOB }],
    })),
  },
  '/api/me': { ...MEMBERS[0], memberId: ADA, username: 'ada', calendarFeeds: [] },
  '/api/me/passkeys': {
    passkeys: [{ id: 'key-1', name: 'Phone', createdAt: isoIn(-9), lastUsedAt: null }],
  },
  '/api/members': { members: MEMBERS },
  [`/api/members/${ADA}/instruments`]: { instruments: [INSTRUMENTS[0]] },
  [`/api/members/${BOB}/instruments`]: { instruments: [INSTRUMENTS[1]] },
  '/api/bars': {
    bars: ['lead', 'contacted', 'booked', 'played', 'cold'].map((status, index) => ({
      id: idOf(1, 10 + index),
      name: `Le Zinc ${status}`,
      status,
      city: 'Paris',
      capacity: 80,
      contactName: null,
      contactEmail: null,
      contactPhone: null,
      contactUrl: null,
      notes: '',
      concertMood: null,
      availableSupport: [],
      ownerMemberId: BOB,
    })),
  },
  '/api/sessions': { sessions: SESSIONS },
  '/api/setlists': { setlists: SETLISTS },
  '/api/songs': { songs: SONGS },
  '/api/compositions': { compositions: [COMPOSITION_ROW] },
  [`/api/sketches/${COMPOSITION}`]: {
    sketch: {
      composition: COMPOSITION_ROW,
      lanes: [{ id: LANE, compositionId: COMPOSITION, name: 'Guitar', position: 0 }],
      clips: [
        {
          id: idOf(9, 2),
          laneId: LANE,
          inspirationId: INSPIRATION,
          startSeconds: 0,
          position: 0,
          offsetMs: 0,
          note: '',
          text: null,
        },
      ],
    },
  },
  '/api/takes': { takes: TAKES },
  [`/api/takes/${TAKE}/comments`]: { comments: [] },
  '/api/tasks': {
    tasks: [
      {
        id: idOf(1, 8),
        title: 'Buy strings',
        notes: '',
        status: 'todo',
        assigneeId: ADA,
        songId: NAIMA,
        sessionId: PRACTICE,
        dueDate: isoIn(3),
      },
      {
        id: idOf(1, 7),
        title: 'Learn the bridge',
        notes: '',
        status: 'todo',
        assigneeId: ADA,
        songId: DREAMS,
        sessionId: null,
        dueDate: null,
      },
      {
        id: idOf(1, 1),
        title: 'Book a van',
        notes: '',
        status: 'todo',
        assigneeId: BOB,
        songId: null,
        sessionId: CONCERT,
        dueDate: null,
      },
    ],
  },
  '/api/transition-comments': {
    comments: [
      { songAId: NAIMA, songBId: DREAMS, comment: 'Swap', updatedAt: isoIn(-1) },
      { songAId: DREAMS, songBId: SO_WHAT, comment: 'Swap', updatedAt: isoIn(-1) },
    ],
  },
  [`/api/transition-comments/${NAIMA}/${DREAMS}`]: {
    comment: { songAId: NAIMA, songBId: DREAMS, comment: 'Swap', updatedAt: isoIn(-1) },
  },
  '/api/streaks': {
    today: TODAY,
    mine: FLAME,
    band: { days: 1, isTodayCounted: true },
    members: MEMBERS.map(({ id, firstName, color }) => ({
      memberId: id,
      firstName,
      color,
      flame: FLAME,
    })),
  },
  '/api/studies/overview': {
    today: TODAY,
    queue: [
      { songId: NAIMA, title: 'Naima', instrumentId: BASS, score: null, isReady: false },
      { songId: DREAMS, title: 'Dreams', instrumentId: BASS, score: null, isReady: false },
    ],
    readiness: {
      concertId: CONCERT,
      date: isoIn(7),
      venue: 'Le Petit Bain',
      songs: [{ songId: NAIMA, title: 'Naima', isReady: false }],
    },
  },
  '/api/outreach/template': { body: 'Hello' },
  '/api/notifications/preferences': { preferences: [{ category: 'takes', enabled: true }] },
  '/api/mastery/defaults': {
    defaults: [
      { memberId: ADA, instrumentId: BASS, score: 7 },
      { memberId: BOB, instrumentId: DRUMS, score: 6 },
    ],
  },
  '/api/inspirations': {
    inspirations: [
      {
        id: INSPIRATION,
        youtubeVideoId: 'dQw4w9WgXcQ',
        title: 'Call Me Maybe',
        artist: 'Carly Rae Jepsen',
        deezerTrackId: null,
        deezerAlbumId: null,
        startSeconds: 31,
        endSeconds: 52,
        note: 'the strings',
        authorMemberId: BOB,
        authorName: 'Bo',
        createdAt: isoIn(-9),
        sketchCount: 1,
      },
    ],
  },
  '/api/improvements': {
    improvements: [
      {
        id: idOf(1, 6),
        title: 'Dark mode',
        details: '',
        status: 'idea',
        kind: 'idea',
        authorMemberId: BOB,
        createdAt: isoIn(-9),
        voteCount: 1,
        votedByViewer: false,
      },
    ],
  },
  '/api/free-slots': {
    slots: [{ start: `${TODAY}T17:00:00.000Z`, end: `${TODAY}T22:00:00.000Z` }],
    excludedMembers: [
      { memberId: BOB, reason: 'no-calendar', calendarName: null, calendarPosition: null },
    ],
  },
  '/api/concert-registrations/upcoming': { concerts: [CONCERT_ANNOUNCED] },
  '/api/concert-registrations/members': { members: MEMBERS },
  '/api/concert-registrations/fan-wishes': { songIds: [DREAMS] },
  '/api/band-links': {
    bandLinks: [
      {
        id: idOf(1, 5),
        label: 'Photos',
        url: 'https://photos.example.com/',
        createdAt: isoIn(-9),
      },
    ],
  },
  '/api/audience/live': { sessionId: CONCERT },
  '/api/oauth/consent': { client: { name: 'Claude' }, scopes: [] },
  '/api/assistant-grants': {
    grants: [{ id: 'grant-1', clientName: 'Claude', createdAt: isoIn(-9), lastUsedAt: null }],
  },
  '/api/spotify/connection': {
    status: 'connected',
    accountId: 'account-1',
    accountName: 'Hugo B.',
  },
  '/api/realtime/ticket': { ticket: 'ticket' },
  '/api/notifications/vapid-public-key': { publicKey: 'key' },
  ...Object.fromEntries(
    SESSIONS.flatMap((session) => [
      [`/api/sessions/${session.id}`, { session }],
      [
        `/api/setlists/by-session/${session.id}`,
        { setlists: SETLISTS.filter(({ sessionIds }) => sessionIds.includes(session.id)) },
      ],
      [
        `/api/gear-items/${session.id}`,
        {
          items: [
            {
              id: idOf(1, 4),
              sessionId: session.id,
              label: 'Bass amp',
              status: 'have',
              memberId: BOB,
              position: 0,
              isInstalled: false,
              stageObject: session.kind === 'concert' ? 'bass-amp' : null,
              model: null,
              placement: null,
              note: null,
            },
          ],
          copySource: null,
        },
      ],
      [
        `/api/concert-registrations/concerts/${session.id}/announcement`,
        { ...CONCERT_ANNOUNCED, sessionId: session.id },
      ],
      [
        `/api/concert-registrations/concerts/${session.id}/registrations`,
        {
          registrations: [
            {
              id: idOf(1, 3),
              firstName: 'Grace',
              email: 'grace@example.com',
              comingFor: { memberId: BOB, firstName: 'Bo' },
              wishedSong: null,
              createdAt: isoIn(-1),
            },
          ],
        },
      ],
      [
        `/api/audience/concerts/${session.id}/state`,
        { state: { round: null, pool: [], ownVotes: [], ballotCount: 0, capacity: 120 } },
      ],
      [`/api/audience/concerts/${session.id}/rounds`, { rounds: [] }],
    ]),
  ),
  ...Object.fromEntries(
    SETLISTS.flatMap(({ id, name, kind }) => [
      [
        `/api/setlists/${id}`,
        { setlist: { id, name, kind, status: null, targetSongCount: 2, spotifyPlaylist: null } },
      ],
      [`/api/setlists/${id}/entries`, { entries: buildEntries(id) }],
      [
        `/api/setlists/${id}/breaks`,
        {
          breaks: [
            { id: `${id}-b`, setlistId: id, label: 'Interval', songsBefore: 2, position: 0 },
          ],
        },
      ],
      [`/api/setlists/${id}/votes`, BOARD],
      [`/api/setlists/${id}/closing-proposal`, { proposal: BOARD.tallies }],
    ]),
  ),
  ...Object.fromEntries(
    SONGS.flatMap((song) => [
      [`/api/songs/${song.id}`, { song }],
      [`/api/songs/${song.id}/preview`, { previewUrl: null }],
    ]),
  ),
};

const EXAMPLES_BY_PARAM: Readonly<Record<string, readonly string[]>> = {
  songId: [NAIMA],
  sessionId: [CONCERT, PRACTICE],
  setlistId: [CONCERT_SETLIST],
  compositionId: [COMPOSITION],
};

function listExamples(param: string): readonly string[] {
  const examples = EXAMPLES_BY_PARAM[param];
  if (examples === undefined) throw new Error(`give an example of :${param} in EXAMPLES_BY_PARAM`);
  return examples;
}

export function listAddresses(): readonly string[] {
  const paths = [...appSource.matchAll(/<Route\s[^>]*?path="([^"]+)"/g)].map(([, path]) =>
    String(path),
  );
  return paths.flatMap((path) => {
    const param = /:(\w+)/.exec(path)?.[1];
    if (param === undefined) return [path];
    return listExamples(param).map((id) => path.replace(`:${param}`, id));
  });
}

export function readBody(path: string): object | undefined {
  return BODY_BY_PATH[path];
}
