import { type Answers, refuse } from '../../../../scripts/screens/screen-walk.types';
import {
  type Answer,
  type Api,
  day,
  memberId,
  readEntries,
  readTakes,
  setlistId,
  setlists,
  songId,
  sessions,
  songs,
  times,
  TODAY,
  uuid,
} from './band.fixture';
import { registrations } from './stage.fixture';

const SOURCE_TRACK_COUNT = 12;
const PLAYLIST_ID = '37i9dQZF1DXcBWIGoYBM5M';
const ACCOUNT_ID = 'pragma-band';
const spotifyPlaylist = { id: PLAYLIST_ID, accountId: ACCOUNT_ID, exportedAt: day(-1) };

const sourceTracks = times(SOURCE_TRACK_COUNT, (index) => ({
  deezerTrackId: String(1000 + index),
  deezerAlbumId: null,
  title: `Source ${String(index + 1)}`,
  artist: 'Nova Reef',
  durationSeconds: 180,
  isrcs: [],
  spotifyTrackId: null,
  spotifyCheckedAt: null,
}));
const mashups = songs.map((song) => (song.id === songId(0) ? { ...song, sourceTracks } : song));

export const MASHUP_ANSWERS: Answers = {
  'GET /api/songs': () => ({ songs: mashups }) satisfies Answer<Api['songs']['$get']>,
  'GET /api/songs/:id': ({ params: { id = '' } }) => ({
    song: mashups.find((song) => song.id === id),
  }),
};

const keepEntries = (count: number): Answer<Api['setlists']['entries']['$get']> => ({
  entries: setlists.flatMap(({ id }) => readEntries(id).entries.slice(0, count)),
});

export const ONE_SONG_ANSWERS: Answers = {
  'GET /api/setlists/entries': () => keepEntries(1),
};

export const EMPTY_SETLIST_ANSWERS: Answers = {
  'GET /api/setlists/entries': () => keepEntries(0),
};

const exportedSetlist: Answer<Api['setlists'][':id']['$get']> = {
  setlist: {
    id: setlistId,
    name: 'Set principal',
    kind: 'manual',
    status: 'locked',
    targetSongCount: null,
    spotifyPlaylist,
  },
};
const connection: Answer<Api['spotify']['connection']['$get']> = {
  status: 'connected',
  accountId: ACCOUNT_ID,
  accountName: 'Pragma',
};
const exported: Answer<Api['setlists'][':id']['spotify-playlist']['$put']> = {
  setlist: exportedSetlist.setlist,
  songs: [],
};

export const PLAYLIST_ANSWERS: Answers = {
  'GET /api/setlists': () =>
    ({
      setlists: setlists.map((setlist) =>
        setlist.id === setlistId ? { ...setlist, spotifyPlaylist } : setlist,
      ),
    }) satisfies Answer<Api['setlists']['$get']>,
  'GET /api/setlists/:id': () => exportedSetlist,
  'GET /api/spotify/connection': () => connection,
  'PUT /api/setlists/:id/spotify-playlist': () => exported,
};

export const EXPORT_REFUSED_ANSWERS: Answers = {
  ...PLAYLIST_ANSWERS,
  'PUT /api/setlists/:id/spotify-playlist': () =>
    refuse(409, { error: 'spotify-connection-expired' }),
};

export const GEAR_CHECKLIST_ANSWERS: Answers = {
  'GET /api/gear-items': () =>
    ({
      items: times(16, (index) => ({
        id: uuid(9, index),
        sessionId: uuid(4, 1),
        label: `Câble ${String(index + 1)}`,
        status: (['to_find', 'asked_of_venue', 'have'] as const)[index % 3] ?? 'have',
        memberId: index % 2 === 0 ? memberId(index % 4) : null,
        position: index,
        isInstalled: false,
        stageObject: null,
        model: null,
        placement: null,
        note: null,
      })),
    }) satisfies Answer<Api['gear-items']['$get']>,
};

const PAST_CONCERT_ID = uuid(4, 50);
export const GEAR_COPY_ANSWERS: Answers = {
  'GET /api/sessions': () =>
    ({
      sessions: [
        ...sessions,
        {
          id: PAST_CONCERT_ID,
          kind: 'concert',
          date: day(-30),
          preparedConcertId: null,
          venue: 'La Maroquinerie',
          capacity: 200,
          friendsCountPerMember: {},
        },
      ],
    }) satisfies Answer<Api['sessions']['$get']>,
  'GET /api/gear-items': () =>
    ({
      items: times(24, (index) => ({
        id: uuid(9, index),
        sessionId: PAST_CONCERT_ID,
        label: `Câble ${String(index + 1)}`,
        status: 'have' as const,
        memberId: null,
        position: index,
        isInstalled: false,
        stageObject: null,
        model: null,
        placement: null,
        note: null,
      })),
    }) satisfies Answer<Api['gear-items']['$get']>,
};

export const OTHERS_TAKES_ANSWERS: Answers = {
  'GET /api/takes': () => ({
    takes: readTakes(0, 'song').takes.map((take, index) => ({
      ...take,
      memberId: index % 2 === 0 ? memberId(1) : uuid(2, 99),
      authorName: index % 2 === 0 ? 'Léa' : null,
    })),
  }),
};

export const UNREAD_ANSWERS: Answers = {
  'GET /api/songs': () => refuse(500),
  'GET /api/setlists': () => refuse(500),
  'GET /api/sessions': () => refuse(500),
};

export const UNREAD_SLOTS_ANSWERS: Answers = { 'GET /api/free-slots': () => refuse(500) };

export const UNKNOWN_SONG_ANSWERS: Answers = {
  'GET /api/songs': () => ({ songs: songs.filter(({ id }) => id !== songId(0)) }),
  'GET /api/songs/:id': () => refuse(404),
};

export const DRAWN_ANSWERS: Answers = {
  'GET /api/concert-registrations/concerts/:id/registrations': () =>
    ({
      registrations: registrations.registrations.map((registration, index) => ({
        ...registration,
        drawnAt: index === 0 ? TODAY : null,
        comingFor: index % 2 === 0 ? { id: memberId(0), firstName: 'Hugo' } : null,
      })),
    }) satisfies Answer<
      Api['concert-registrations']['concerts'][':sessionId']['registrations']['$get']
    >,
};

export const CONSENT_ANSWERS: Answers = {
  'GET /api/oauth/consent': () =>
    ({ clientName: 'Claude Code', memberFirstName: 'Hugo' }) satisfies Answer<
      Api['oauth']['consent']['$get']
    >,
};
