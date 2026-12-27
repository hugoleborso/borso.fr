import { type Answers, refuse } from '../../../../scripts/screens/screen-walk.types';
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
  setlistId,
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
  transitions,
  bandLinks,
  announcements,
  registrations,
  preferences,
  grants,
  signedDownload,
} from './stage.fixture';

const members: Answer<Api['members']['$get']> = { members: MEMBERS };
export const SOCKET_PATH = '/realtime';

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
const breaks: Answer<Api['setlists']['breaks']['$get']> = {
  breaks: [{ id: uuid(20, 0), setlistId, label: 'Pause', position: 3, songsBefore: 3 }],
};
const spotify: Answer<Api['spotify']['connection']['$get']> = {
  status: 'none',
  accountId: null,
  accountName: null,
};
const spreadGear = gear.items;

export const ANSWERS: Answers = {
  'GET /api/songs': readSongs,
  'GET /api/songs/:id': ({ params: { id = '' } }) => readSong(id) ?? refuse(404),
  'GET /api/sessions': () => ({ sessions }) satisfies Answer<Api['sessions']['$get']>,
  'GET /api/sessions/:id': ({ params: { id = '' } }) => readSession(id) ?? refuse(404),
  'GET /api/setlists': () => ({ setlists }) satisfies Answer<Api['setlists']['$get']>,
  'GET /api/setlists/entries': () =>
    ({
      entries: setlists.flatMap(({ id }) => readEntries(id).entries),
    }) satisfies Answer<Api['setlists']['entries']['$get']>,
  'GET /api/setlists/breaks': () => breaks,
  'GET /api/setlists/votes': () =>
    ({ votes: [] }) satisfies Answer<Api['setlists']['votes']['$get']>,
  'GET /api/setlists/:id': ({ params: { id = '' } }) => readSetlist(id) ?? refuse(404),
  'GET /api/setlists/:id/entries': ({ params: { id = '' } }) => readEntries(id),
  'GET /api/setlists/:id/votes': ({ params: { id = '' } }) => readVotes(id),
  'GET /api/members': () => members,
  'GET /api/members/instruments': () =>
    ({
      memberInstruments: MEMBERS.flatMap(({ id }, index) => [
        { memberId: id, instrumentId: instrumentId(index) },
        { memberId: id, instrumentId: instrumentId(index + 1) },
      ]),
    }) satisfies Answer<Api['members']['instruments']['$get']>,
  'GET /api/me': () => SIGNED_IN_MEMBER,
  'GET /api/me/passkeys': () => ({ passkeys: [] }) satisfies Answer<Api['me']['passkeys']['$get']>,
  'GET /api/instruments': () => instruments,
  'GET /api/tasks': () => tasks,
  'GET /api/streaks': () => streaks,
  'GET /api/studies/overview': () => studies,
  'GET /api/mastery/defaults': () =>
    ({ defaults: [] }) satisfies Answer<Api['mastery']['defaults']['$get']>,
  'GET /api/mastery/overrides': () =>
    ({
      overrides: songs.map(({ id }, index) => ({
        memberId: memberId(0),
        instrumentId: instrumentId(0),
        songId: id,
        score: index % 11,
      })),
    }) satisfies Answer<Api['mastery']['overrides']['$get']>,
  'GET /api/mastery/history': () =>
    ({
      changes: times(12, (index) => ({
        memberId: memberId(0),
        instrumentId: instrumentId(0),
        songId: songId(0),
        score: index % 11,
        changedAt: day(index - 12),
      })),
    }) satisfies Answer<Api['mastery']['history']['$get']>,
  'GET /api/concert-registrations/upcoming': () => upcoming,
  'GET /api/concert-registrations/announcements': () => announcements,
  'GET /api/concert-registrations/concerts/:id/registrations': () => registrations,
  'GET /api/concert-registrations/fan-wishes': () =>
    ({ songIds: [songId(1), songId(3)] }) satisfies Answer<
      Api['concert-registrations']['fan-wishes']['$get']
    >,
  'GET /api/gear-items': () => ({ items: spreadGear }) satisfies Answer<Api['gear-items']['$get']>,
  'GET /api/takes': ({ query }) => {
    const song = query.get('songId');
    return song === null
      ? readTakes(0, 'session')
      : readTakes(
          songs.findIndex(({ id }) => id === song),
          'song',
        );
  },
  'GET /api/takes/comments': () => comments,
  'GET /api/transition-comments': () => transitions,
  'GET /api/audience/concerts/:id/state': () => audience,
  'GET /api/audience/concerts/:id/rounds': () => rounds,
  'GET /api/audience/live': () => ({ sessionId: null }),
  'GET /api/free-slots': () => freeSlots,
  'GET /api/band-links': () => bandLinks,
  'GET /api/bars': () => bars,
  'GET /api/outreach/template': () =>
    ({ body: null }) satisfies Answer<Api['outreach']['template']['$get']>,
  'GET /api/improvements': () => improvements,
  'GET /api/inspirations': () => inspirations,
  'GET /api/compositions': () => compositions,
  'GET /api/sketches/lanes': () => ({ lanes: sketch.sketch.lanes }),
  'GET /api/sketches/clips': () => ({ clips: sketch.sketch.clips }),
  'GET /api/notifications/preferences': () => preferences,
  'GET /api/assistant-grants': () => grants,
  'GET /api/realtime/ticket': () =>
    ({ url: `wss://socket.test${SOCKET_PATH}`, ticket: 'ticket' }) satisfies Answer<
      Api['realtime']['ticket']['$get']
    >,
  'GET /api/spotify/connection': () => spotify,
  'POST /api/uploads/sign-get': () => signedDownload,
  'POST /api/audience/concerts/:id/ballot': () => ({ ballotToken: 'ballot' }),
};
