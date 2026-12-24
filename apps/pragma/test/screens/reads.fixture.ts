import {
  type Answer,
  type Api,
  concertId,
  day,
  flame,
  instrumentId,
  memberId,
  MEMBERS,
  NOTE,
  readEntries,
  readSession,
  readSetlist,
  readSong,
  readSongs,
  readTakes,
  readVotes,
  sessions,
  SET_SONG_COUNT,
  setlists,
  SONG_COUNT,
  songId,
  songs,
  times,
  TODAY,
  uuid,
  viewer,
} from './band.fixture';
import {
  audience,
  rounds,
  freeSlots,
  bars,
  improvements,
  inspirations,
  compositions,
  sketch,
  comments,
  transition,
  transitions,
  bandLinks,
  announcement,
  registrations,
  preferences,
  grants,
  signedDownload,
} from './stage.fixture';

const members: Answer<Api['members']['$get']> = { members: MEMBERS };
export const SIGNED_IN_MEMBER: Answer<Api['me']['$get']> = {
  ...viewer,
  username: 'hugo',
  phone: null,
  email: null,
  calendarFeeds: [],
};
const instruments: Answer<Api['instruments']['$get']> = {
  instruments: (
    [
      ['Chant', 'vocal', 'mic-vocal'],
      ['Guitare', 'harmonic', 'guitar'],
      ['Batterie', 'percussive', 'drum'],
      ['Basse', 'harmonic', 'bass'],
      ['Clavier', 'harmonic', 'piano'],
      ['Chœurs', 'vocal', 'choir'],
    ] as const
  ).map(([name, family, icon], index) => ({
    id: instrumentId(index),
    name,
    family,
    icon,
    position: index,
    players: [{ memberId: memberId(index % 4) }],
  })),
};
const memberInstruments: Answer<Api['members'][':id']['instruments']['$get']> = {
  instruments: instruments.instruments
    .slice(0, 2)
    .map(({ players: _, ...instrument }) => instrument),
};
const tasks: Answer<Api['tasks']['$get']> = {
  tasks: times(SONG_COUNT, (index) => ({
    id: uuid(8, index),
    title: `Tâche ${String(index)}`,
    notes: NOTE,
    status: (['todo', 'doing', 'done'] as const)[index % 3] ?? 'todo',
    assigneeId: memberId(index % 2),
    songId: index % 2 === 0 ? songId(0) : null,
    sessionId: index % 5 === 0 ? concertId : null,
    dueDate: day(index - 5),
  })),
};
const streaks: Answer<Api['streaks']['$get']> = {
  today: TODAY.slice(0, 10),
  mine: flame,
  band: { days: 13, isTodayCounted: true },
  members: MEMBERS.map(({ id, firstName, color }) => ({ memberId: id, firstName, color, flame })),
};
const studies: Answer<Api['studies']['overview']['$get']> = {
  today: TODAY.slice(0, 10),
  queue: songs.slice(0, 9).map(({ id, title }) => ({
    songId: id,
    title,
    instrumentId: instrumentId(0),
    score: null,
    isReady: false,
  })),
  readiness: {
    concertId,
    date: day(7),
    venue: 'Le Petit Bain',
    songs: songs
      .slice(0, SET_SONG_COUNT)
      .map(({ id, title }) => ({ songId: id, title, isReady: false })),
  },
};
const upcoming: Answer<Api['concert-registrations']['upcoming']['$get']> = {
  concerts: [
    {
      sessionId: concertId,
      date: day(7),
      venue: 'Le Petit Bain',
      message: 'Portes à 20 h, premier morceau à 20 h 30.',
      posterUrl: null,
      prize: null,
    },
  ],
};
const gear: Answer<Api['gear-items'][':sessionId']['$get']> = {
  items: (
    [
      ['Multiprise', 'to_find', null],
      ['Sono', 'asked_of_venue', 'left-speaker'],
      ['Clavier Nord', 'have', null],
      ['Ampli guitare', 'have', null],
    ] as const
  ).map(([label, status, stageObject], position) => ({
    id: uuid(9, position),
    sessionId: concertId,
    label,
    status,
    memberId: null,
    position,
    isInstalled: false,
    stageObject,
    model: null,
    placement: null,
    note: null,
  })),
  copySource: null,
};
type Read = (parameters: readonly string[], query: URLSearchParams) => unknown;

export const READS: Readonly<Record<string, Read>> = {
  '/api/songs': readSongs,
  '/api/songs/:id': ([id = '']) => readSong(id),
  '/api/sessions': () => ({ sessions }) satisfies Answer<Api['sessions']['$get']>,
  '/api/sessions/:id': ([id = '']) => readSession(id),
  '/api/setlists': () => ({ setlists }) satisfies Answer<Api['setlists']['$get']>,
  '/api/setlists/by-session/:id': ([id = '']) =>
    ({
      setlists: setlists.filter(({ sessionIds }) => sessionIds.includes(id)),
    }) satisfies Answer<Api['setlists']['by-session'][':sessionId']['$get']>,
  '/api/setlists/:id': ([id = '']) => readSetlist(id),
  '/api/setlists/:id/entries': ([id = '']) => readEntries(id),
  '/api/setlists/:id/breaks': () =>
    ({ breaks: [] }) satisfies Answer<Api['setlists'][':id']['breaks']['$get']>,
  '/api/setlists/:id/votes': ([id = '']) => readVotes(id),
  '/api/members': () => members,
  '/api/members/:id/instruments': () => memberInstruments,
  '/api/me': () => SIGNED_IN_MEMBER,
  '/api/me/passkeys': () => ({ passkeys: [] }) satisfies Answer<Api['me']['passkeys']['$get']>,
  '/api/instruments': () => instruments,
  '/api/tasks': () => tasks,
  '/api/streaks': () => streaks,
  '/api/studies/overview': () => studies,
  '/api/mastery/defaults': () =>
    ({ defaults: [] }) satisfies Answer<Api['mastery']['defaults']['$get']>,
  '/api/concert-registrations/upcoming': () => upcoming,
  '/api/concert-registrations/concerts/:id/registrations': () => registrations,
  '/api/concert-registrations/concerts/:id/announcement': () => announcement,
  '/api/gear-items/:id': () => gear,
  '/api/takes': (_, query) => {
    const song = query.get('songId');
    return song === null
      ? readTakes(0, 'session')
      : readTakes(
          songs.findIndex(({ id }) => id === song),
          'song',
        );
  },
  '/api/takes/:id/comments': () => comments,
  '/api/transition-comments': () => transitions,
  '/api/transition-comments/:a/:b': ([a]) => (a === songId(0) ? { comment: transition } : null),
  '/api/audience/concerts/:id/state': () => audience,
  '/api/audience/concerts/:id/rounds': () => rounds,
  '/api/free-slots': () => freeSlots,
  '/api/band-links': () => bandLinks,
  '/api/bars': () => bars,
  '/api/outreach/template': () =>
    ({ body: null }) satisfies Answer<Api['outreach']['template']['$get']>,
  '/api/improvements': () => improvements,
  '/api/inspirations': () => inspirations,
  '/api/compositions': () => compositions,
  '/api/sketches/:id': () => sketch,
  '/api/notifications/preferences': () => preferences,
  '/api/assistant-grants': () => grants,
  'POST /api/uploads/sign-get': () => signedDownload,
  'POST /api/audience/concerts/:id/ballot': () => ({ ballotToken: 'ballot' }),
};
