// @vitest-environment jsdom
import type { BandCollectionName } from '@domain/read-group.core';
import { BLANK_SONG_DRAFT } from '../../routes/catalog/song-draft.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readKeptRoutes } from '../../../../test/kept-routes-file-utils';
import { BandProvider } from '../band/band-provider.test-utils';
import { whenBandStarted } from '../band/band-start.test-utils';
import { useBandChange } from '../band/band-change.hook';
import { changeBandRow, readBand } from '../band/band.setup';
import { EMPTY_BAND_ANSWERS } from '../band/fake-band-server.test-utils';
import { BAND_CHANGE_REQUESTS, type BandChangeName } from './change-requests.queries';
import type { BandChangeRequests, ChangeSeenAgain } from '../band/change-runner.setup';
import { useRevokeAssistantGrant } from './assistant-grants.queries';
import { useAddBandLink, useDeleteBandLink } from './band-links.queries';
import { useCreateBar, useDeleteBar, useUpdateBar } from './bars.queries';
import {
  useCatalogueComposition,
  useCreateComposition,
  useDeleteComposition,
  useRenameComposition,
} from './compositions.queries';
import { useRemoveConcertPoster, useSaveConcertAnnouncement } from './concert-announcement.queries';
import { useDrawWinners, useRemoveConcertRegistration } from './concert-friends.queries';
import {
  useCreateImprovement,
  useDeleteImprovement,
  useUpdateImprovement,
  useVoteOnImprovement,
} from './improvements.queries';
import {
  useCreateInspiration,
  useDeleteInspiration,
  useUpdateInspiration,
} from './inspirations.queries';
import { useSetNotificationPreference } from './notifications.queries';
import { useSaveOutreachTemplate } from './outreach.queries';
import {
  useAddSketchLane,
  useDeleteSketchLane,
  useMoveSketchClip,
  usePlaceSketchClip,
  useRemoveSketchClip,
  useRenameSketchLane,
} from './sketches.queries';
import {
  useCreateInstrument,
  useDeleteInstrument,
  useReorderInstruments,
  useUpdateInstrument,
} from './instruments.queries';
import { useDeleteMasteryDefault, useSaveMasteryDefault } from './mastery.queries';
import { useRemoveCalendarFeed, useSaveContactDetails } from './me.queries';
import {
  useAssignMemberInstruments,
  useCreateMember,
  useDeleteMember,
  useUpdateMember,
} from './members.queries';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './queries.test-utils';
import { useCreateSong, useDeleteSong, useUpdateSong } from './songs.queries';
import {
  useCopyGearItems,
  useCreateGearItem,
  useDeleteGearItem,
  useUpdateGearItem,
} from './gear-items.queries';
import { useCreateSession, useDeleteSession, useUpdateSession } from './sessions.queries';
import {
  useDeleteSetlistBreak,
  useInsertSetlistBreak,
  useRenameSetlistBreak,
} from './setlist-breaks.queries';
import {
  useAddSetlistEntries,
  useDeleteSetlistEntry,
  useReorderSetlist,
  useRestoreSetlistEntry,
  useUpdateSetlistEntry,
} from './setlist-entries.queries';
import {
  useCreateSetlist,
  useDeleteSetlist,
  useLinkSetlistToSession,
  useRenameSetlist,
  useUnlinkSetlistFromSession,
} from './setlists.queries';
import { useCreateTakeComment, useDeleteTake, useDeleteTakeComment } from './takes.queries';
import { useCreateTask, useDeleteTask, useUpdateTask } from './tasks.queries';
import { useSaveTransitionComment } from './transitions.queries';
import { useCloseVote, useScoreSong, useSetVoteStatus } from './voting.queries';

const ADA = 'member-1';
const BOB = 'member-2';
const BASS = { id: 'bass', name: 'Bass', family: 'harmonic', icon: 'bass', position: 0 };
const DRUMS = { id: 'drums', name: 'Drums', family: 'percussive', icon: 'drum', position: 1 };
const SONG = {
  id: 'song-1',
  title: 'Naima',
  artist: 'Coltrane',
  status: 'idea',
  notes: '',
  defaultLineup: { [ADA]: ['bass'] },
  deezerTrackId: '3135556',
  sourceTracks: [],
  createdAt: '2026-10-01T00:00:00.000Z',
};
const PICKED_TRACK = {
  deezerTrackId: '92719900',
  deezerAlbumId: '9410086',
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: ['AUAP09000014'],
};
const DRAWN_TRACK = { ...PICKED_TRACK, spotifyTrackId: null, spotifyCheckedAt: null };
const SUMMED_TRACKS = { durationSeconds: 292, sourceTracks: [DRAWN_TRACK] };
const HOME_FEED = { id: 'feed-1', label: 'home' };
const WORK_FEED = { id: 'feed-2', label: 'work' };

const CONCERT = {
  id: 'concert-1',
  kind: 'concert',
  date: '2026-12-20T20:00:00.000Z',
  venue: 'La Java',
  capacity: 80,
  preparedConcertId: null,
  friendsCountPerMember: { [ADA]: 2 },
};
const EARLIER_CONCERT = { ...CONCERT, id: 'concert-0', date: '2026-11-20T20:00:00.000Z' };
const SETLIST = {
  id: 'set-1',
  name: 'The evening',
  kind: 'manual',
  status: 'voting',
  songCount: 2,
  songIds: ['song-1', 'song-2'],
  sessionIds: ['concert-0'],
  targetSongCount: 10,
  sessionPlaces: [{ sessionId: 'concert-0', position: 0 }],
};
const PLAIN = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
const OPENER = { id: 'entry-1', setlistId: 'set-1', songId: 'song-1', position: 0, ...PLAIN };
const PAUSE = { id: 'break-1', setlistId: 'set-1', position: 1, label: 'Bar', songsBefore: 1 };
const CLOSER = { id: 'entry-2', setlistId: 'set-1', songId: 'song-2', position: 2, ...PLAIN };
const ITEMS_SEEN = [
  { id: 'entry-1', songId: 'song-1', ...PLAIN },
  { id: 'break-1', label: 'Bar' },
  { id: 'entry-2', songId: 'song-2', ...PLAIN },
];
const VOTE = { setlistId: 'set-1', memberId: ADA, songId: 'song-1', points: 2, updatedAt: '2026' };
const UNPLACED = {
  isInstalled: false,
  stageObject: null,
  model: null,
  placement: null,
  note: null,
};
const AMP = {
  ...UNPLACED,
  id: 'gear-1',
  sessionId: 'concert-0',
  label: 'Amp',
  status: 'have',
  memberId: ADA,
  position: 0,
};
const TASK = {
  id: 'task-1',
  title: 'Strings',
  notes: 'Nickel',
  status: 'todo',
  assigneeId: null,
  songId: null,
  sessionId: null,
  dueDate: null,
};
const NEW_ID = expect.any(String);
const COMPOSITION = { id: 'compo-1', title: 'New 7', songId: null, createdAt: '2026-11-13' };
const LANE = { id: 'lane-1', compositionId: 'compo-1', name: 'Drums', position: 0 };
const CLIP = { id: 'clip-1', laneId: 'lane-1', inspirationId: 'insp-1', offsetSeconds: 4 };
const INSPIRATION_FIELDS = {
  youtubeVideoId: 'dQw4w9WgXcQ',
  title: 'Call Me Maybe',
  artist: 'Carly Rae Jepsen',
  deezerTrackId: null,
  deezerAlbumId: null,
  startSeconds: 52,
  endSeconds: 64,
  note: 'the trumpet',
};
const INSPIRATION = {
  ...INSPIRATION_FIELDS,
  id: 'insp-1',
  authorMemberId: BOB,
  authorName: 'Bo',
  createdAt: '2026-11-13',
  sketchCount: 1,
};
const IMPROVEMENT = {
  id: 'better-1',
  title: 'Dark mode',
  details: '',
  status: 'idea',
  kind: 'idea',
  authorMemberId: BOB,
  createdAt: '2026-10-01',
  voteCount: 2,
  votedByViewer: true,
};
const UNVOTED = { ...IMPROVEMENT, id: 'better-2', voteCount: 0, votedByViewer: false };
const BAR = {
  id: 'bar-1',
  name: 'Le Zinc',
  status: 'lead',
  notes: '',
  city: null,
  capacity: null,
  contactName: null,
  contactEmail: null,
  contactPhone: null,
  ownerMemberId: null,
  concertMood: null,
  availableSupport: [],
};
const BAND_LINK = {
  id: 'link-1',
  label: 'Photos',
  url: 'https://photos.example.com',
  createdAt: '2026-10-01',
};

const TAKE = {
  id: 'take-1',
  songId: 'song-1',
  sessionId: null,
  memberId: BOB,
  authorName: 'Bo',
  objectKey: 'take/song-1/take-1.webm',
  contentType: 'audio/webm',
  durationSeconds: 120,
  recordedAt: '2026-10-18T18:00:00.000Z',
  createdAt: '2026-10-18T18:00:00.000Z',
  commentCount: 1,
};
const TAKE_COMMENT = {
  id: 'said-1',
  takeId: 'take-1',
  memberId: BOB,
  authorName: 'Bo',
  body: 'Late',
  atSeconds: null,
  createdAt: '2026-10-19T18:00:00.000Z',
};
const ANNOUNCEMENT = {
  sessionId: 'concert-1',
  message: 'Free entry',
  posterS3Key: 'poster/concert-1/seen.png',
  posterUrl: '/api/concert-registrations/concerts/gig/poster?file=1.png',
  prizeLabel: '3 beers',
  prizeIcon: 'beer',
};
const FRIEND = {
  id: 'friend-1',
  firstName: 'Zoe',
  email: 'zoe@example.com',
  registeredAt: '2026-11-20T18:00:00.000Z',
  drawnAt: null,
  comingFor: null,
  wishedSong: null,
};

const ANSWERS: Readonly<Record<string, object>> = {
  ...EMPTY_BAND_ANSWERS,
  '/api/songs': { songs: [SONG] },
  '/api/sessions': { sessions: [CONCERT, EARLIER_CONCERT] },
  '/api/setlists': { setlists: [SETLIST] },
  '/api/setlists/entries': { entries: [OPENER, CLOSER] },
  '/api/setlists/breaks': { breaks: [PAUSE] },
  '/api/setlists/votes': { votes: [VOTE] },
  '/api/gear-items': { items: [AMP] },
  '/api/tasks': { tasks: [TASK] },
  '/api/instruments': { instruments: [BASS, DRUMS] },
  '/api/compositions': { compositions: [COMPOSITION] },
  '/api/sketches/lanes': { lanes: [LANE] },
  '/api/sketches/clips': { clips: [CLIP] },
  '/api/inspirations': { inspirations: [INSPIRATION] },
  '/api/improvements': { improvements: [IMPROVEMENT, UNVOTED] },
  '/api/bars': { bars: [BAR] },
  '/api/band-links': { bandLinks: [BAND_LINK] },
  '/api/outreach/template': { body: 'Hello' },
  '/api/takes': { takes: [TAKE] },
  '/api/takes/comments': { comments: [TAKE_COMMENT] },
  '/api/concert-registrations/announcements': { announcements: [ANNOUNCEMENT] },
  '/api/concert-registrations/concerts/concert-1/registrations': { registrations: [FRIEND] },
  '/api/notifications/preferences': { preferences: [{ category: 'takes', enabled: true }] },
  '/api/assistant-grants': {
    grants: [{ id: 'grant-1', clientName: 'Claude', createdAt: '2026-10-01', lastUsedAt: null }],
  },
  '/api/members': {
    members: [
      { id: ADA, firstName: 'Ada', color: '#111111', phone: null, email: null },
      { id: BOB, firstName: 'Bo', color: '#222222', phone: null, email: null },
    ],
  },
  '/api/members/instruments': {
    memberInstruments: [
      { memberId: ADA, instrumentId: 'bass' },
      { memberId: BOB, instrumentId: 'drums' },
    ],
  },
  '/api/mastery/defaults': { defaults: [{ memberId: ADA, instrumentId: 'bass', score: 7 }] },
  '/api/transition-comments': {
    comments: [{ songAId: 'song-1', songBId: 'song-2', comment: 'Slow', updatedAt: '2026-10-01' }],
  },
  '/api/me': {
    memberId: ADA,
    firstName: 'Ada',
    phone: '+331',
    email: null,
    calendarFeeds: [HOME_FEED, WORK_FEED],
  },
};

interface Case {
  readonly request: BandChangeName;
  readonly on: string;
  readonly useChange: () => () => Promise<unknown>;
  readonly list: BandCollectionName;
  readonly sent: { readonly route: string; readonly body: unknown };
  readonly shown: readonly object[];
}

const CASES: readonly Case[] = [
  {
    request: 'createSong',
    on: 'a new song',
    useChange: () => {
      const { mutateAsync } = useCreateSong();
      return () =>
        mutateAsync({ id: 'song-2', title: 'So What', status: 'idea', defaultLineup: {} });
    },
    list: 'songs',
    sent: {
      route: 'POST /api/songs',
      body: expect.objectContaining({ id: 'song-2', title: 'So What', status: 'idea', artist: '' }),
    },
    shown: [SONG, { id: 'song-2', title: 'So What', links: [], charts: [] }],
  },
  {
    request: 'updateSong',
    on: 'one field out of a form that holds them all',
    useChange: () => {
      const { mutateAsync } = useUpdateSong();
      return () =>
        mutateAsync({
          id: 'song-1',
          title: 'Naima',
          artist: 'John Coltrane',
          status: 'idea',
          notes: '',
          defaultLineup: { [ADA]: ['bass'] },
          deezerTrackId: '3135556',
          sourceTracks: [],
          seen: 'as-shown',
        });
    },
    list: 'songs',
    sent: {
      route: 'PUT /api/songs/song-1',
      body: { artist: 'John Coltrane', seen: { artist: 'Coltrane' } },
    },
    shown: [{ ...SONG, artist: 'John Coltrane' }],
  },
  {
    request: 'createSong',
    on: 'a new song made of source tracks',
    useChange: () => {
      const { mutateAsync } = useCreateSong();
      return () =>
        mutateAsync({
          id: 'song-2',
          title: 'Pragma Struck',
          status: 'idea',
          defaultLineup: {},
          durationSeconds: 292,
          sourceTracks: [PICKED_TRACK],
        });
    },
    list: 'songs',
    sent: {
      route: 'POST /api/songs',
      body: expect.objectContaining({
        id: 'song-2',
        deezerTrackId: null,
        durationSeconds: 292,
        sourceTracks: [PICKED_TRACK],
      }),
    },
    shown: [SONG, { id: 'song-2', title: 'Pragma Struck', sourceTracks: [DRAWN_TRACK] }],
  },
  {
    request: 'updateSong',
    on: 'the first source track of a song that had its own track',
    useChange: () => {
      const { mutateAsync } = useUpdateSong();
      return () =>
        mutateAsync({
          id: 'song-1',
          title: 'Naima',
          artist: 'Coltrane',
          status: 'idea',
          notes: '',
          defaultLineup: { [ADA]: ['bass'] },
          deezerTrackId: null,
          sourceTracks: [PICKED_TRACK],
          seen: 'as-shown',
        });
    },
    list: 'songs',
    sent: {
      route: 'PUT /api/songs/song-1',
      body: {
        deezerTrackId: null,
        sourceTracks: [PICKED_TRACK],
        sourceTracksSeen: [],
        seen: { deezerTrackId: '3135556' },
      },
    },
    shown: [{ ...SONG, deezerTrackId: null, durationSeconds: 292, sourceTracks: [DRAWN_TRACK] }],
  },
  {
    request: 'updateSong',
    on: 'source tracks and what the form showed, whatever the list holds at the save',
    useChange: () => {
      const { mutateAsync } = useUpdateSong();
      return () =>
        mutateAsync({
          id: 'song-1',
          deezerTrackId: null,
          sourceTracks: [PICKED_TRACK],
          sourceTracksSeen: ['2100'],
          seen: { ...BLANK_SONG_DRAFT, deezerTrackId: null },
        });
    },
    list: 'songs',
    sent: {
      route: 'PUT /api/songs/song-1',
      body: {
        deezerTrackId: null,
        sourceTracks: [PICKED_TRACK],
        sourceTracksSeen: ['2100'],
        seen: { deezerTrackId: null },
      },
    },
    shown: [{ ...SONG, deezerTrackId: null, durationSeconds: 292, sourceTracks: [DRAWN_TRACK] }],
  },
  {
    request: 'updateSong',
    on: 'a change an earlier version kept, with the sum its form computed',
    useChange: () => {
      const { songs } = readBand().collections;
      const { mutateAsync } = useBandChange((patch: typeof SUMMED_TRACKS) =>
        changeBandRow('updateSong', 'songs', 'song-1', {
          patch,
          draw: () => {
            songs.update('song-1', (song) => {
              Object.assign(song, patch);
            });
          },
          seen: 'as-shown',
        }),
      );
      return () => mutateAsync(SUMMED_TRACKS);
    },
    list: 'songs',
    sent: {
      route: 'PUT /api/songs/song-1',
      body: { ...SUMMED_TRACKS, sourceTracks: [PICKED_TRACK] },
    },
    shown: [{ ...SONG, ...SUMMED_TRACKS }],
  },
  {
    request: 'deleteSong',
    on: 'a song',
    useChange: () => {
      const { mutateAsync } = useDeleteSong();
      return () => mutateAsync({ id: 'song-1' });
    },
    list: 'songs',
    sent: { route: 'DELETE /api/songs/song-1', body: null },
    shown: [],
  },
  {
    request: 'createInstrument',
    on: 'an instrument with no icon picked',
    useChange: () => {
      const { mutateAsync } = useCreateInstrument();
      return () => mutateAsync({ id: 'cello', name: 'Cello', family: 'harmonic' });
    },
    list: 'instruments',
    sent: {
      route: 'POST /api/instruments',
      body: expect.objectContaining({ id: 'cello', name: 'Cello', family: 'harmonic' }),
    },
    shown: [BASS, DRUMS, { id: 'cello', name: 'Cello', icon: 'music', players: [] }],
  },
  {
    request: 'updateInstrument',
    on: 'the name of an instrument',
    useChange: () => {
      const { mutateAsync } = useUpdateInstrument();
      return () =>
        mutateAsync({
          id: 'bass',
          name: 'Fretless',
          family: 'harmonic',
          icon: 'bass',
          seen: 'as-shown',
        });
    },
    list: 'instruments',
    sent: {
      route: 'PUT /api/instruments/bass',
      body: { seen: { name: 'Bass' }, name: 'Fretless' },
    },
    shown: [{ ...BASS, name: 'Fretless' }, DRUMS],
  },
  {
    request: 'reorderInstruments',
    on: 'two instruments',
    useChange: () => {
      const { mutateAsync } = useReorderInstruments();
      return () =>
        mutateAsync({ instrumentIds: ['drums', 'bass'], instrumentIdsSeen: ['bass', 'drums'] });
    },
    list: 'instruments',
    sent: {
      route: 'PUT /api/instruments/order',
      body: { instrumentIdsSeen: ['bass', 'drums'], instrumentIds: ['drums', 'bass'] },
    },
    shown: [
      { ...BASS, position: 1 },
      { ...DRUMS, position: 0 },
    ],
  },
  {
    request: 'deleteInstrument',
    on: 'an instrument',
    useChange: () => {
      const { mutateAsync } = useDeleteInstrument();
      return () => mutateAsync({ id: 'bass' });
    },
    list: 'instruments',
    sent: { route: 'DELETE /api/instruments/bass', body: null },
    shown: [DRUMS],
  },
  {
    request: 'createMember',
    on: 'a member',
    useChange: () => {
      const { mutateAsync } = useCreateMember();
      return () => mutateAsync({ id: 'member-3', firstName: 'Cy', color: '#333333' });
    },
    list: 'members',
    sent: {
      route: 'POST /api/members',
      body: {
        id: 'member-3',
        firstName: 'Cy',
        color: '#333333',
        avatarS3Key: null,
        phone: null,
        email: null,
      },
    },
    shown: [{ id: ADA }, { id: BOB }, { id: 'member-3', firstName: 'Cy' }],
  },
  {
    request: 'updateMember',
    on: 'the colour of a member',
    useChange: () => {
      const { mutateAsync } = useUpdateMember();
      return () => mutateAsync({ id: ADA, firstName: 'Ada', color: '#999999', seen: 'as-shown' });
    },
    list: 'members',
    sent: {
      route: `PUT /api/members/${ADA}`,
      body: { seen: { color: '#111111' }, color: '#999999' },
    },
    shown: [{ id: ADA, color: '#999999' }, { id: BOB }],
  },
  {
    request: 'deleteMember',
    on: 'a member',
    useChange: () => {
      const { mutateAsync } = useDeleteMember();
      return () => mutateAsync({ id: BOB });
    },
    list: 'members',
    sent: { route: `DELETE /api/members/${BOB}`, body: null },
    shown: [{ id: ADA }],
  },
  {
    request: 'assignMemberInstruments',
    on: 'one instrument put in the place of another',
    useChange: () => {
      const { mutateAsync } = useAssignMemberInstruments();
      return () => mutateAsync({ memberId: ADA, instrumentIds: ['drums'] });
    },
    list: 'memberInstruments',
    sent: {
      route: `PUT /api/members/${ADA}/instruments`,
      body: { instrumentIdsSeen: ['bass'], instrumentIds: ['drums'] },
    },
    shown: [
      { memberId: ADA, instrumentId: 'drums' },
      { memberId: BOB, instrumentId: 'drums' },
    ],
  },
  {
    request: 'saveMasteryDefault',
    on: 'a score that exists',
    useChange: () => {
      const { mutateAsync } = useSaveMasteryDefault();
      return () => mutateAsync({ memberId: ADA, instrumentId: 'bass', score: 9 });
    },
    list: 'masteryDefaults',
    sent: {
      route: 'PUT /api/mastery/defaults',
      body: { seen: { score: 7 }, memberId: ADA, instrumentId: 'bass', score: 9 },
    },
    shown: [{ memberId: ADA, instrumentId: 'bass', score: 9 }],
  },
  {
    request: 'saveMasteryDefault',
    on: 'a first score',
    useChange: () => {
      const { mutateAsync } = useSaveMasteryDefault();
      return () => mutateAsync({ memberId: BOB, instrumentId: 'drums', score: 4 });
    },
    list: 'masteryDefaults',
    sent: {
      route: 'PUT /api/mastery/defaults',
      body: { seen: { score: null }, memberId: BOB, instrumentId: 'drums', score: 4 },
    },
    shown: [
      { memberId: ADA, instrumentId: 'bass', score: 7 },
      { memberId: BOB, instrumentId: 'drums', score: 4 },
    ],
  },
  {
    request: 'deleteMasteryDefault',
    on: 'a score',
    useChange: () => {
      const { mutateAsync } = useDeleteMasteryDefault();
      return () => mutateAsync({ memberId: ADA, instrumentId: 'bass' });
    },
    list: 'masteryDefaults',
    sent: { route: `DELETE /api/mastery/defaults/${ADA}/bass`, body: null },
    shown: [],
  },
  {
    request: 'saveTransitionNote',
    on: 'a note that exists',
    useChange: () => {
      const { mutateAsync } = useSaveTransitionComment();
      return () =>
        mutateAsync({ a: 'song-1', b: 'song-2', comment: 'Fast', seen: { comment: 'Slow' } });
    },
    list: 'transitionNotes',
    sent: {
      route: 'PUT /api/transition-comments/song-1/song-2',
      body: { seen: { comment: 'Slow' }, comment: 'Fast' },
    },
    shown: [{ songAId: 'song-1', songBId: 'song-2', comment: 'Fast' }],
  },
  {
    request: 'saveTransitionNote',
    on: 'the first note of the other way round',
    useChange: () => {
      const { mutateAsync } = useSaveTransitionComment();
      return () =>
        mutateAsync({ a: 'song-2', b: 'song-1', comment: 'Wait', seen: { comment: null } });
    },
    list: 'transitionNotes',
    sent: {
      route: 'PUT /api/transition-comments/song-2/song-1',
      body: { seen: { comment: null }, comment: 'Wait' },
    },
    shown: [{ comment: 'Slow' }, { songAId: 'song-2', songBId: 'song-1', comment: 'Wait' }],
  },
  {
    request: 'saveContactDetails',
    on: 'the address, beside a phone number left as it was',
    useChange: () => {
      const { mutateAsync } = useSaveContactDetails();
      return () => mutateAsync({ phone: '+331', email: 'ada@x.org', seen: 'as-shown' });
    },
    list: 'me',
    sent: { route: 'PUT /api/me/contact', body: { seen: { email: null }, email: 'ada@x.org' } },
    shown: [{ memberId: ADA, phone: '+331', email: 'ada@x.org' }],
  },
  {
    request: 'removeCalendarFeed',
    on: 'one calendar out of two',
    useChange: () => {
      const { mutateAsync } = useRemoveCalendarFeed();
      return () => mutateAsync({ id: 'feed-1' });
    },
    list: 'me',
    sent: { route: 'DELETE /api/me/calendar-feeds/feed-1', body: null },
    shown: [{ memberId: ADA, calendarFeeds: [WORK_FEED] }],
  },
  {
    request: 'createSession',
    on: 'a concert',
    useChange: () => {
      const { mutateAsync } = useCreateSession();
      return () =>
        mutateAsync({
          id: 'gig',
          kind: 'concert',
          date: CONCERT.date,
          venue: 'Glazart',
          capacity: 90,
        });
    },
    list: 'sessions',
    sent: {
      route: 'POST /api/sessions',
      body: {
        id: 'gig',
        kind: 'concert',
        date: CONCERT.date,
        venue: 'Glazart',
        capacity: 90,
        friendsCountPerMember: {},
      },
    },
    shown: [CONCERT, EARLIER_CONCERT, { id: 'gig', venue: 'Glazart', capacity: 90 }],
  },
  {
    request: 'createSession',
    on: 'a concert, whose public page can be written at once',
    useChange: () => {
      const { mutateAsync } = useCreateSession();
      return () =>
        mutateAsync({
          id: 'gig',
          kind: 'concert',
          date: CONCERT.date,
          venue: 'Glazart',
          capacity: 90,
        });
    },
    list: 'announcements',
    sent: {
      route: 'POST /api/sessions',
      body: {
        id: 'gig',
        kind: 'concert',
        date: CONCERT.date,
        venue: 'Glazart',
        capacity: 90,
        friendsCountPerMember: {},
      },
    },
    shown: [ANNOUNCEMENT, { sessionId: 'gig', message: null, posterUrl: null, prizeLabel: null }],
  },
  {
    request: 'createSession',
    on: 'a practice found among the free slots',
    useChange: () => {
      const { mutateAsync } = useCreateSession();
      return () =>
        mutateAsync({
          id: 'practice-1',
          kind: 'practice',
          date: CONCERT.date,
          origin: 'free_slot',
        });
    },
    list: 'sessions',
    sent: {
      route: 'POST /api/sessions',
      body: {
        id: 'practice-1',
        kind: 'practice',
        date: CONCERT.date,
        preparedConcertId: null,
        origin: 'free_slot',
      },
    },
    shown: [CONCERT, EARLIER_CONCERT, { id: 'practice-1', kind: 'practice', venue: null }],
  },
  {
    request: 'updateSession',
    on: 'the room of a concert, beside the friends left as they were',
    useChange: () => {
      const { mutateAsync } = useUpdateSession();
      return () =>
        mutateAsync({
          id: 'concert-1',
          venue: 'La Java',
          seen: 'as-shown',
          capacity: 120,
          friendsCountPerMember: { [ADA]: 2 },
        });
    },
    list: 'sessions',
    sent: { route: 'PUT /api/sessions/concert-1', body: { seen: { capacity: 80 }, capacity: 120 } },
    shown: [{ ...CONCERT, capacity: 120 }, EARLIER_CONCERT],
  },
  {
    request: 'deleteSession',
    on: 'a concert',
    useChange: () => {
      const { mutateAsync } = useDeleteSession();
      return () => mutateAsync({ id: 'concert-1' });
    },
    list: 'sessions',
    sent: { route: 'DELETE /api/sessions/concert-1', body: null },
    shown: [EARLIER_CONCERT],
  },
  {
    request: 'createSetlist',
    on: 'a setlist of a session',
    useChange: () => {
      const { mutateAsync } = useCreateSetlist();
      return () => mutateAsync({ id: 'set-2', name: 'Encore', sessionId: 'concert-0' });
    },
    list: 'setlists',
    sent: {
      route: 'POST /api/setlists',
      body: { id: 'set-2', name: 'Encore', sessionId: 'concert-0' },
    },
    shown: [
      SETLIST,
      {
        id: 'set-2',
        name: 'Encore',
        status: 'locked',
        sessionPlaces: [{ sessionId: 'concert-0', position: 1 }],
      },
    ],
  },
  {
    request: 'createSetlist',
    on: 'a setlist of no session',
    useChange: () => {
      const { mutateAsync } = useCreateSetlist();
      return () => mutateAsync({ id: 'set-2', name: 'Encore', sessionId: null });
    },
    list: 'setlists',
    sent: { route: 'POST /api/setlists', body: { id: 'set-2', name: 'Encore', sessionId: null } },
    shown: [SETLIST, { id: 'set-2', sessionIds: [], sessionPlaces: [] }],
  },
  {
    request: 'renameSetlist',
    on: 'its name',
    useChange: () => {
      const { mutateAsync } = useRenameSetlist();
      return () => mutateAsync({ setlistId: 'set-1', name: 'The night', nameSeen: 'The evening' });
    },
    list: 'setlists',
    sent: {
      route: 'PUT /api/setlists/set-1',
      body: { seen: { name: 'The evening' }, name: 'The night' },
    },
    shown: [{ ...SETLIST, name: 'The night' }],
  },
  {
    request: 'deleteSetlist',
    on: 'a setlist',
    useChange: () => {
      const { mutateAsync } = useDeleteSetlist();
      return () => mutateAsync({ setlistId: 'set-1' });
    },
    list: 'setlists',
    sent: { route: 'DELETE /api/setlists/set-1', body: null },
    shown: [],
  },
  {
    request: 'linkSetlist',
    on: 'a second session',
    useChange: () => {
      const { mutateAsync } = useLinkSetlistToSession();
      return () => mutateAsync({ setlistId: 'set-1', sessionId: 'concert-1' });
    },
    list: 'setlists',
    sent: { route: 'POST /api/setlists/set-1/sessions', body: { sessionId: 'concert-1' } },
    shown: [{ id: 'set-1', sessionIds: ['concert-0', 'concert-1'] }],
  },
  {
    request: 'unlinkSetlist',
    on: 'its only session',
    useChange: () => {
      const { mutateAsync } = useUnlinkSetlistFromSession();
      return () => mutateAsync({ setlistId: 'set-1', sessionId: 'concert-0' });
    },
    list: 'setlists',
    sent: { route: 'DELETE /api/setlists/set-1/sessions/concert-0', body: null },
    shown: [{ id: 'set-1', sessionIds: [], sessionPlaces: [] }],
  },
  {
    request: 'addSetlistEntries',
    on: 'two songs after the last one',
    useChange: () => {
      const { mutateAsync } = useAddSetlistEntries();
      return () =>
        mutateAsync({ id: 'batch-1', setlistId: 'set-1', songIds: ['song-3', 'song-4'] });
    },
    list: 'setlistEntries',
    sent: {
      route: 'POST /api/setlists/set-1/entries/batch',
      body: { songIds: ['song-3', 'song-4'], entryIds: [NEW_ID, NEW_ID] },
    },
    shown: [
      OPENER,
      CLOSER,
      { songId: 'song-3', position: 3, notes: '' },
      { songId: 'song-4', position: 4 },
    ],
  },
  {
    request: 'updateSetlistEntry',
    on: 'the note, beside a capo left as it was',
    useChange: () => {
      const { mutateAsync } = useUpdateSetlistEntry();
      return () =>
        mutateAsync({
          setlistId: 'set-1',
          entryId: 'entry-1',
          notes: 'Slow',
          capo: null,
          seen: 'as-shown',
        });
    },
    list: 'setlistEntries',
    sent: {
      route: 'PUT /api/setlists/set-1/entries/entry-1',
      body: { seen: { notes: '' }, notes: 'Slow' },
    },
    shown: [{ ...OPENER, notes: 'Slow' }, CLOSER],
  },
  {
    request: 'deleteSetlistEntry',
    on: 'a song',
    useChange: () => {
      const { mutateAsync } = useDeleteSetlistEntry();
      return () => mutateAsync({ setlistId: 'set-1', entryId: 'entry-1' });
    },
    list: 'setlistEntries',
    sent: { route: 'DELETE /api/setlists/set-1/entries/entry-1', body: null },
    shown: [CLOSER],
  },
  {
    request: 'restoreSetlistEntry',
    on: 'a song put back before the last one',
    useChange: () => {
      const { mutateAsync } = useRestoreSetlistEntry();
      return () =>
        mutateAsync({
          setlistId: 'set-1',
          entry: { ...OPENER, id: 'entry-3', notes: 'Slow', lineupOverride: { [ADA]: ['bass'] } },
          precedingIds: ['entry-1', 'break-1'],
        });
    },
    list: 'setlistEntries',
    sent: {
      route: 'POST /api/setlists/set-1/entries',
      body: {
        ...PLAIN,
        id: 'entry-3',
        songId: 'song-1',
        notes: 'Slow',
        lineupOverride: { [ADA]: ['bass'] },
        precedingIds: ['entry-1', 'break-1'],
      },
    },
    shown: [OPENER, { id: 'entry-3', position: 2, notes: 'Slow' }, { ...CLOSER, position: 3 }],
  },
  {
    request: 'reorderSetlist',
    on: 'an order that names the break',
    useChange: () => {
      const { mutateAsync } = useReorderSetlist();
      return () => mutateAsync({ setlistId: 'set-1', entryIds: ['entry-2', 'entry-1', 'break-1'] });
    },
    list: 'setlistEntries',
    sent: {
      route: 'PUT /api/setlists/set-1/reorder',
      body: {
        entryIds: ['entry-2', 'entry-1', 'break-1'],
        entryIdsSeen: ['entry-1', 'break-1', 'entry-2'],
      },
    },
    shown: [
      { ...OPENER, position: 1 },
      { ...CLOSER, position: 0 },
    ],
  },
  {
    request: 'insertSetlistBreak',
    on: 'a break after the last song',
    useChange: () => {
      const { mutateAsync } = useInsertSetlistBreak();
      return () => mutateAsync({ id: 'break-2', setlistId: 'set-1', afterEntryId: 'entry-2' });
    },
    list: 'setlistBreaks',
    sent: {
      route: 'POST /api/setlists/set-1/breaks',
      body: { id: 'break-2', afterEntryId: 'entry-2', label: '' },
    },
    shown: [PAUSE, { id: 'break-2', label: '', position: 3 }],
  },
  {
    request: 'renameSetlistBreak',
    on: 'its label',
    useChange: () => {
      const { mutateAsync } = useRenameSetlistBreak();
      return () =>
        mutateAsync({ setlistId: 'set-1', breakId: 'break-1', label: 'Raffle', labelSeen: 'Bar' });
    },
    list: 'setlistBreaks',
    sent: {
      route: 'PUT /api/setlists/set-1/breaks/break-1',
      body: { seen: { label: 'Bar' }, label: 'Raffle' },
    },
    shown: [{ ...PAUSE, label: 'Raffle' }],
  },
  {
    request: 'deleteSetlistBreak',
    on: 'a break',
    useChange: () => {
      const { mutateAsync } = useDeleteSetlistBreak();
      return () => mutateAsync({ setlistId: 'set-1', breakId: 'break-1' });
    },
    list: 'setlistBreaks',
    sent: { route: 'DELETE /api/setlists/set-1/breaks/break-1', body: null },
    shown: [],
  },
  {
    request: 'scoreSong',
    on: 'a first score',
    useChange: () => {
      const { mutateAsync } = useScoreSong('set-1');
      return () => mutateAsync({ songId: 'song-2', points: 3 });
    },
    list: 'setlistVotes',
    sent: { route: 'PUT /api/setlists/set-1/votes/song-2', body: { points: 3 } },
    shown: [VOTE, { memberId: ADA, songId: 'song-2', points: 3 }],
  },
  {
    request: 'scoreSong',
    on: 'a score taken back',
    useChange: () => {
      const { mutateAsync } = useScoreSong('set-1');
      return () => mutateAsync({ songId: 'song-1', points: 0 });
    },
    list: 'setlistVotes',
    sent: { route: 'PUT /api/setlists/set-1/votes/song-1', body: { points: 0 } },
    shown: [{ memberId: ADA, songId: 'song-1', points: 0 }],
  },
  {
    request: 'setVoteStatus',
    on: 'a vote that ends, with the same number of songs',
    useChange: () => {
      const { mutateAsync } = useSetVoteStatus('set-1');
      return () => mutateAsync({ status: 'locked', targetSongCount: 10, seen: 'as-shown' });
    },
    list: 'setlists',
    sent: {
      route: 'PUT /api/setlists/set-1/vote-status',
      body: { seen: { status: 'voting' }, status: 'locked' },
    },
    shown: [{ ...SETLIST, status: 'locked' }],
  },
  {
    request: 'setVoteStatus',
    on: 'another number of songs',
    useChange: () => {
      const { mutateAsync } = useSetVoteStatus('set-1');
      return () => mutateAsync({ status: 'voting', targetSongCount: 12, seen: 'as-shown' });
    },
    list: 'setlists',
    sent: {
      route: 'PUT /api/setlists/set-1/vote-status',
      body: { seen: { targetSongCount: 10 }, targetSongCount: 12 },
    },
    shown: [{ ...SETLIST, targetSongCount: 12 }],
  },
  {
    request: 'closeVote',
    on: 'the songs it keeps in place of those listed',
    useChange: () => {
      const { mutateAsync } = useCloseVote('set-1');
      return () => mutateAsync({ songIds: ['song-3', 'song-1', 'song-4'], itemsSeen: ITEMS_SEEN });
    },
    list: 'setlistEntries',
    sent: {
      route: 'POST /api/setlists/set-1/close',
      body: {
        songIds: ['song-3', 'song-1', 'song-4'],
        entryIds: [NEW_ID, NEW_ID, NEW_ID],
        itemsSeen: ITEMS_SEEN,
      },
    },
    shown: [
      { songId: 'song-3', position: 0 },
      { songId: 'song-1', position: 1 },
      { songId: 'song-4', position: 2 },
    ],
  },
  {
    request: 'createGearItem',
    on: 'an item after the last one',
    useChange: () => {
      const { mutateAsync } = useCreateGearItem();
      return () =>
        mutateAsync({
          id: 'gear-2',
          sessionId: 'concert-0',
          label: 'Cable',
          status: 'to_find',
          memberId: null,
          stageObject: null,
        });
    },
    list: 'gearItems',
    sent: {
      route: 'POST /api/gear-items/concert-0',
      body: { ...UNPLACED, id: 'gear-2', label: 'Cable', status: 'to_find', memberId: null },
    },
    shown: [AMP, { id: 'gear-2', label: 'Cable', position: 1 }],
  },
  {
    request: 'updateGearItem',
    on: 'another holder, sent with the status it goes with',
    useChange: () => {
      const { mutateAsync } = useUpdateGearItem();
      return () =>
        mutateAsync({
          sessionId: 'concert-0',
          id: 'gear-1',
          status: 'have',
          memberId: BOB,
          seen: 'as-shown',
        });
    },
    list: 'gearItems',
    sent: {
      route: 'PUT /api/gear-items/concert-0/gear-1',
      body: { seen: { memberId: ADA, status: 'have' }, status: 'have', memberId: BOB },
    },
    shown: [{ ...AMP, memberId: BOB }],
  },
  {
    request: 'updateGearItem',
    on: 'the label alone',
    useChange: () => {
      const { mutateAsync } = useUpdateGearItem();
      return () =>
        mutateAsync({ sessionId: 'concert-0', id: 'gear-1', label: 'Bass amp', seen: 'as-shown' });
    },
    list: 'gearItems',
    sent: {
      route: 'PUT /api/gear-items/concert-0/gear-1',
      body: { seen: { label: 'Amp' }, label: 'Bass amp' },
    },
    shown: [{ ...AMP, label: 'Bass amp' }],
  },
  {
    request: 'deleteGearItem',
    on: 'an item',
    useChange: () => {
      const { mutateAsync } = useDeleteGearItem();
      return () => mutateAsync({ sessionId: 'concert-0', id: 'gear-1' });
    },
    list: 'gearItems',
    sent: { route: 'DELETE /api/gear-items/concert-0/gear-1', body: null },
    shown: [],
  },
  {
    request: 'copyGearItems',
    on: 'the gear of an earlier concert',
    useChange: () => {
      const { mutateAsync } = useCopyGearItems();
      return () => mutateAsync({ sessionId: 'concert-1', fromSessionId: 'concert-0' });
    },
    list: 'gearItems',
    sent: {
      route: 'POST /api/gear-items/concert-1/copy',
      body: { fromSessionId: 'concert-0', copies: [{ itemId: 'gear-1', id: NEW_ID }] },
    },
    shown: [AMP, { ...AMP, id: NEW_ID, sessionId: 'concert-1' }],
  },
  {
    request: 'createTask',
    on: 'a task with its title alone',
    useChange: () => {
      const { mutateAsync } = useCreateTask();
      return () => mutateAsync({ id: 'task-2', title: 'Van' });
    },
    list: 'tasks',
    sent: { route: 'POST /api/tasks', body: { ...TASK, id: 'task-2', title: 'Van', notes: '' } },
    shown: [TASK, { id: 'task-2', title: 'Van', status: 'todo' }],
  },
  {
    request: 'updateTask',
    on: 'its title, beside notes left as they were',
    useChange: () => {
      const { mutateAsync } = useUpdateTask();
      return () => mutateAsync({ id: 'task-1', title: 'Picks', notes: 'Nickel', seen: 'as-shown' });
    },
    list: 'tasks',
    sent: { route: 'PUT /api/tasks/task-1', body: { seen: { title: 'Strings' }, title: 'Picks' } },
    shown: [{ ...TASK, title: 'Picks' }],
  },
  {
    request: 'deleteTask',
    on: 'a task',
    useChange: () => {
      const { mutateAsync } = useDeleteTask();
      return () => mutateAsync({ id: 'task-1' });
    },
    list: 'tasks',
    sent: { route: 'DELETE /api/tasks/task-1', body: null },
    shown: [],
  },
  {
    request: 'createComposition',
    on: 'a composition',
    useChange: () => {
      const { mutateAsync } = useCreateComposition();
      return () => mutateAsync({ id: 'compo-2', title: 'New 8' });
    },
    list: 'compositions',
    sent: { route: 'POST /api/compositions', body: { id: 'compo-2', title: 'New 8' } },
    shown: [COMPOSITION, { id: 'compo-2', title: 'New 8', songId: null }],
  },
  {
    request: 'renameComposition',
    on: 'its title',
    useChange: () => {
      const { mutateAsync } = useRenameComposition();
      return () => mutateAsync({ id: 'compo-1', title: 'Avignon', titleSeen: 'New 7' });
    },
    list: 'compositions',
    sent: {
      route: 'PATCH /api/compositions/compo-1',
      body: { seen: { title: 'New 7' }, title: 'Avignon' },
    },
    shown: [{ ...COMPOSITION, title: 'Avignon' }],
  },
  {
    request: 'deleteComposition',
    on: 'a composition, with the clips of its sketch',
    useChange: () => {
      const { mutateAsync } = useDeleteComposition();
      return () => mutateAsync({ id: 'compo-1' });
    },
    list: 'sketchClips',
    sent: { route: 'DELETE /api/compositions/compo-1', body: null },
    shown: [],
  },
  {
    request: 'catalogueComposition',
    on: 'a song under the id the phone gives it',
    useChange: () => {
      const { mutateAsync } = useCatalogueComposition();
      return () => mutateAsync({ id: 'compo-1' });
    },
    list: 'songs',
    sent: { route: 'POST /api/compositions/compo-1/catalogue', body: { songId: NEW_ID } },
    shown: [SONG, { id: NEW_ID, title: 'New 7', status: 'idea', origin: 'original' }],
  },
  {
    request: 'addSketchLane',
    on: 'a lane',
    useChange: () => {
      const { mutateAsync } = useAddSketchLane();
      return () =>
        mutateAsync({ compositionId: 'compo-1', id: 'lane-2', name: 'Brass', position: 1 });
    },
    list: 'sketchLanes',
    sent: {
      route: 'POST /api/sketches/compo-1/lanes',
      body: { id: 'lane-2', name: 'Brass', position: 1 },
    },
    shown: [LANE, { id: 'lane-2', compositionId: 'compo-1', name: 'Brass', position: 1 }],
  },
  {
    request: 'renameSketchLane',
    on: 'its name',
    useChange: () => {
      const { mutateAsync } = useRenameSketchLane();
      return () =>
        mutateAsync({ compositionId: 'compo-1', laneId: 'lane-1', name: 'Kit', nameSeen: 'Drums' });
    },
    list: 'sketchLanes',
    sent: {
      route: 'PATCH /api/sketches/compo-1/lanes/lane-1',
      body: { seen: { name: 'Drums' }, name: 'Kit' },
    },
    shown: [{ ...LANE, name: 'Kit' }],
  },
  {
    request: 'deleteSketchLane',
    on: 'a lane, with its clips',
    useChange: () => {
      const { mutateAsync } = useDeleteSketchLane();
      return () => mutateAsync({ compositionId: 'compo-1', laneId: 'lane-1' });
    },
    list: 'sketchClips',
    sent: { route: 'DELETE /api/sketches/compo-1/lanes/lane-1', body: null },
    shown: [],
  },
  {
    request: 'placeSketchClip',
    on: 'a clip',
    useChange: () => {
      const { mutateAsync } = usePlaceSketchClip();
      return () =>
        mutateAsync({
          compositionId: 'compo-1',
          id: 'clip-2',
          laneId: 'lane-1',
          inspirationId: 'insp-1',
          offsetSeconds: 9,
        });
    },
    list: 'sketchClips',
    sent: {
      route: 'POST /api/sketches/compo-1/clips',
      body: { ...CLIP, id: 'clip-2', offsetSeconds: 9 },
    },
    shown: [CLIP, { ...CLIP, id: 'clip-2', offsetSeconds: 9 }],
  },
  {
    request: 'moveSketchClip',
    on: 'its moment, on the lane it was on',
    useChange: () => {
      const { mutateAsync } = useMoveSketchClip();
      return () =>
        mutateAsync({
          compositionId: 'compo-1',
          clipId: 'clip-1',
          laneId: 'lane-1',
          offsetSeconds: 9,
        });
    },
    list: 'sketchClips',
    sent: {
      route: 'PATCH /api/sketches/compo-1/clips/clip-1',
      body: { seen: { offsetSeconds: 4 }, offsetSeconds: 9 },
    },
    shown: [{ ...CLIP, offsetSeconds: 9 }],
  },
  {
    request: 'removeSketchClip',
    on: 'a clip',
    useChange: () => {
      const { mutateAsync } = useRemoveSketchClip();
      return () => mutateAsync({ compositionId: 'compo-1', clipId: 'clip-1' });
    },
    list: 'sketchClips',
    sent: { route: 'DELETE /api/sketches/compo-1/clips/clip-1', body: null },
    shown: [],
  },
  {
    request: 'createInspiration',
    on: 'an inspiration, without its author',
    useChange: () => {
      const { mutateAsync } = useCreateInspiration();
      return () =>
        mutateAsync({
          id: 'insp-2',
          fields: INSPIRATION_FIELDS,
          author: { memberId: ADA, firstName: 'Ada' },
        });
    },
    list: 'inspirations',
    sent: { route: 'POST /api/inspirations', body: { ...INSPIRATION_FIELDS, id: 'insp-2' } },
    shown: [
      INSPIRATION,
      {
        ...INSPIRATION_FIELDS,
        id: 'insp-2',
        authorMemberId: ADA,
        authorName: 'Ada',
        sketchCount: 0,
      },
    ],
  },
  {
    request: 'updateInspiration',
    on: 'its note, out of a form that holds every field',
    useChange: () => {
      const { mutateAsync } = useUpdateInspiration();
      return () =>
        mutateAsync({
          id: 'insp-1',
          changes: { ...INSPIRATION_FIELDS, note: 'the bass' },
          seen: 'as-shown',
        });
    },
    list: 'inspirations',
    sent: {
      route: 'PATCH /api/inspirations/insp-1',
      body: { seen: { note: 'the trumpet' }, note: 'the bass' },
    },
    shown: [{ ...INSPIRATION, note: 'the bass' }],
  },
  {
    request: 'updateInspiration',
    on: 'the end of its passage, sent with its start',
    useChange: () => {
      const { mutateAsync } = useUpdateInspiration();
      return () =>
        mutateAsync({
          id: 'insp-1',
          changes: { ...INSPIRATION_FIELDS, endSeconds: 70 },
          seen: 'as-shown',
        });
    },
    list: 'inspirations',
    sent: {
      route: 'PATCH /api/inspirations/insp-1',
      body: { seen: { endSeconds: 64, startSeconds: 52 }, startSeconds: 52, endSeconds: 70 },
    },
    shown: [{ ...INSPIRATION, endSeconds: 70 }],
  },
  {
    request: 'deleteInspiration',
    on: 'an inspiration',
    useChange: () => {
      const { mutateAsync } = useDeleteInspiration();
      return () => mutateAsync({ id: 'insp-1' });
    },
    list: 'inspirations',
    sent: { route: 'DELETE /api/inspirations/insp-1', body: null },
    shown: [],
  },
  {
    request: 'createImprovement',
    on: 'an improvement with its title alone',
    useChange: () => {
      const { mutateAsync } = useCreateImprovement();
      return () => mutateAsync({ id: 'better-3', title: 'Louder' });
    },
    list: 'improvements',
    sent: {
      route: 'POST /api/improvements',
      body: { id: 'better-3', title: 'Louder', details: '', status: 'idea', kind: 'idea' },
    },
    shown: [
      IMPROVEMENT,
      UNVOTED,
      { id: 'better-3', title: 'Louder', authorMemberId: ADA, voteCount: 0 },
    ],
  },
  {
    request: 'updateImprovement',
    on: 'its status',
    useChange: () => {
      const { mutateAsync } = useUpdateImprovement();
      return () =>
        mutateAsync({ id: 'better-1', title: 'Dark mode', status: 'shipped', seen: 'as-shown' });
    },
    list: 'improvements',
    sent: {
      route: 'PUT /api/improvements/better-1',
      body: { seen: { status: 'idea' }, status: 'shipped' },
    },
    shown: [{ ...IMPROVEMENT, status: 'shipped' }, UNVOTED],
  },
  {
    request: 'deleteImprovement',
    on: 'an improvement',
    useChange: () => {
      const { mutateAsync } = useDeleteImprovement();
      return () => mutateAsync({ id: 'better-1' });
    },
    list: 'improvements',
    sent: { route: 'DELETE /api/improvements/better-1', body: null },
    shown: [UNVOTED],
  },
  {
    request: 'voteOnImprovement',
    on: 'a vote taken back',
    useChange: () => {
      const { mutateAsync } = useVoteOnImprovement();
      return () => mutateAsync({ id: 'better-1', intent: 'withdraw' });
    },
    list: 'improvements',
    sent: { route: 'DELETE /api/improvements/better-1/vote', body: null },
    shown: [{ ...IMPROVEMENT, votedByViewer: false, voteCount: 1 }, UNVOTED],
  },
  {
    request: 'voteOnImprovement',
    on: 'a vote',
    useChange: () => {
      const { mutateAsync } = useVoteOnImprovement();
      return () => mutateAsync({ id: 'better-2', intent: 'cast' });
    },
    list: 'improvements',
    sent: { route: 'PUT /api/improvements/better-2/vote', body: null },
    shown: [IMPROVEMENT, { ...UNVOTED, votedByViewer: true, voteCount: 1 }],
  },
  {
    request: 'createBar',
    on: 'a bar',
    useChange: () => {
      const { mutateAsync } = useCreateBar();
      return () => mutateAsync({ id: 'bar-2', name: 'La Cave', status: 'lead' });
    },
    list: 'bars',
    sent: { route: 'POST /api/bars', body: { ...BAR, id: 'bar-2', name: 'La Cave' } },
    shown: [BAR, { id: 'bar-2', name: 'La Cave', status: 'lead', availableSupport: [] }],
  },
  {
    request: 'updateBar',
    on: 'its status, beside the support it already had',
    useChange: () => {
      const { mutateAsync } = useUpdateBar();
      return () =>
        mutateAsync({ id: 'bar-1', status: 'booked', availableSupport: [], seen: 'as-shown' });
    },
    list: 'bars',
    sent: { route: 'PUT /api/bars/bar-1', body: { seen: { status: 'lead' }, status: 'booked' } },
    shown: [{ ...BAR, status: 'booked' }],
  },
  {
    request: 'deleteBar',
    on: 'a bar',
    useChange: () => {
      const { mutateAsync } = useDeleteBar();
      return () => mutateAsync({ id: 'bar-1' });
    },
    list: 'bars',
    sent: { route: 'DELETE /api/bars/bar-1', body: null },
    shown: [],
  },
  {
    request: 'addBandLink',
    on: 'a link',
    useChange: () => {
      const { mutateAsync } = useAddBandLink();
      return () =>
        mutateAsync({ id: 'link-2', label: 'Videos', url: 'https://videos.example.com' });
    },
    list: 'bandLinks',
    sent: {
      route: 'POST /api/band-links',
      body: { id: 'link-2', label: 'Videos', url: 'https://videos.example.com' },
    },
    shown: [BAND_LINK, { id: 'link-2', label: 'Videos' }],
  },
  {
    request: 'deleteBandLink',
    on: 'a link',
    useChange: () => {
      const { mutateAsync } = useDeleteBandLink();
      return () => mutateAsync({ id: 'link-1' });
    },
    list: 'bandLinks',
    sent: { route: 'DELETE /api/band-links/link-1', body: null },
    shown: [],
  },
  {
    request: 'saveOutreachTemplate',
    on: 'the message to the bars',
    useChange: () => {
      const { mutateAsync } = useSaveOutreachTemplate();
      return () => mutateAsync({ body: 'Good evening', bodySeen: 'Hello' });
    },
    list: 'outreachTemplate',
    sent: {
      route: 'PUT /api/outreach/template',
      body: { seen: { body: 'Hello' }, body: 'Good evening' },
    },
    shown: [{ body: 'Good evening' }],
  },
  {
    request: 'deleteTake',
    on: 'a take',
    useChange: () => {
      const { mutateAsync } = useDeleteTake();
      return () => mutateAsync({ takeId: 'take-1' });
    },
    list: 'takes',
    sent: { route: 'DELETE /api/takes/take-1', body: null },
    shown: [],
  },
  {
    request: 'deleteTake',
    on: 'a take, whose comments leave with it',
    useChange: () => {
      const { mutateAsync } = useDeleteTake();
      return () => mutateAsync({ takeId: 'take-1' });
    },
    list: 'takeComments',
    sent: { route: 'DELETE /api/takes/take-1', body: null },
    shown: [],
  },
  {
    request: 'createTakeComment',
    on: 'a comment pinned to a moment',
    useChange: () => {
      const { mutateAsync } = useCreateTakeComment();
      return () => mutateAsync({ id: 'said-2', takeId: 'take-1', body: 'Slower', atSeconds: 12 });
    },
    list: 'takeComments',
    sent: {
      route: 'POST /api/takes/take-1/comments',
      body: { id: 'said-2', body: 'Slower', atSeconds: 12 },
    },
    shown: [TAKE_COMMENT, { id: 'said-2', body: 'Slower', memberId: ADA, authorName: 'Ada' }],
  },
  {
    request: 'deleteTakeComment',
    on: 'a comment',
    useChange: () => {
      const { mutateAsync } = useDeleteTakeComment();
      return () => mutateAsync({ commentId: 'said-1' });
    },
    list: 'takeComments',
    sent: { route: 'DELETE /api/takes/take-1/comments/said-1', body: null },
    shown: [],
  },
  {
    request: 'saveAnnouncement',
    on: 'the prize out of a form that holds the message too',
    useChange: () => {
      const { mutateAsync } = useSaveConcertAnnouncement();
      return () =>
        mutateAsync({
          sessionId: 'concert-1',
          message: 'Free entry',
          prizeLabel: '2 tickets',
          prizeIcon: 'ticket',
          seen: 'as-shown',
        });
    },
    list: 'announcements',
    sent: {
      route: 'PATCH /api/concert-registrations/concerts/concert-1/announcement',
      body: {
        seen: { prizeIcon: 'beer', prizeLabel: '3 beers' },
        prizeLabel: '2 tickets',
        prizeIcon: 'ticket',
      },
    },
    shown: [{ ...ANNOUNCEMENT, prizeLabel: '2 tickets', prizeIcon: 'ticket' }],
  },
  {
    request: 'saveConcertPoster',
    on: 'a poster taken off',
    useChange: () => {
      const { mutateAsync } = useRemoveConcertPoster();
      return () => mutateAsync({ sessionId: 'concert-1' });
    },
    list: 'announcements',
    sent: {
      route: 'PATCH /api/concert-registrations/concerts/concert-1/announcement',
      body: { posterS3Key: null, seen: { posterS3Key: ANNOUNCEMENT.posterS3Key } },
    },
    shown: [{ ...ANNOUNCEMENT, posterS3Key: null, posterUrl: null }],
  },
  {
    request: 'removeRegistration',
    on: 'a friend of the next concert',
    useChange: () => {
      const { mutateAsync } = useRemoveConcertRegistration('concert-1');
      return () => mutateAsync({ sessionId: 'concert-1', registrationId: 'friend-1' });
    },
    list: 'registrations',
    sent: {
      route: 'DELETE /api/concert-registrations/concerts/concert-1/registrations/friend-1',
      body: null,
    },
    shown: [],
  },
  {
    request: 'drawWinners',
    on: 'the next concert, whose winners only the server knows',
    useChange: () => {
      const { mutateAsync } = useDrawWinners('concert-1');
      return () => mutateAsync({ replacesWinners: false });
    },
    list: 'registrations',
    sent: {
      route: 'POST /api/concert-registrations/concerts/concert-1/registrations/draw',
      body: { replacesWinners: false },
    },
    shown: [FRIEND],
  },
  {
    request: 'setNotificationPreference',
    on: 'one category',
    useChange: () => {
      const { mutateAsync } = useSetNotificationPreference();
      return () => mutateAsync({ category: 'takes', enabled: false });
    },
    list: 'notificationPreferences',
    sent: {
      route: 'PUT /api/notifications/preferences',
      body: { category: 'takes', enabled: false },
    },
    shown: [{ category: 'takes', enabled: false }],
  },
  {
    request: 'revokeAssistantGrant',
    on: 'an assistant',
    useChange: () => {
      const { mutateAsync } = useRevokeAssistantGrant();
      return () => mutateAsync({ grantId: 'grant-1' });
    },
    list: 'assistantGrants',
    sent: { route: 'DELETE /api/assistant-grants/grant-1', body: null },
    shown: [],
  },
];

const OFTEN = { interval: 1 } as const;

const SONG_CHANGE = {
  collection: 'songs',
  type: 'update',
  key: 'song-1',
  original: {},
  modified: {},
  changes: {},
} as const;

const SEEN_NOW: Readonly<
  Record<string, { readonly change: ChangeSeenAgain; readonly seen: unknown }>
> = {
  updateSong: {
    change: { mutations: [SONG_CHANGE], input: { artist: 'Ohm', sourceTracks: [PICKED_TRACK] } },
    seen: { seen: { artist: 'Coltrane' }, sourceTracksSeen: [] },
  },
  reorderSetlist: {
    change: { mutations: [], input: { setlistId: 'set-1', entryIds: ['entry-2', 'entry-1'] } },
    seen: { entryIdsSeen: ['entry-1', 'break-1', 'entry-2'] },
  },
  closeVote: {
    change: {
      mutations: [{ ...SONG_CHANGE, collection: 'setlists', key: 'set-1' }],
      input: { songIds: ['song-1'], entryIds: ['entry-3'] },
    },
    seen: { itemsSeen: ITEMS_SEEN },
  },
  reorderInstruments: {
    change: { mutations: [], input: { instrumentIds: ['drums', 'bass'] } },
    seen: { instrumentIdsSeen: ['bass', 'drums'] },
  },
  assignMemberInstruments: {
    change: { mutations: [], input: { memberId: ADA, instrumentIds: ['drums'] } },
    seen: { instrumentIdsSeen: ['bass'] },
  },
  saveConcertPoster: {
    change: { mutations: [], input: { sessionId: 'concert-1', posterS3Key: null } },
    seen: { posterS3Key: ANNOUNCEMENT.posterS3Key },
  },
};

const NO_SCREEN_WRITES_IT = [
  'PATCH /api/takes/:id/comments/:commentId',
  'PUT /api/mastery/overrides',
];
const CARRIES_THE_TOKEN_OF_A_VISITOR = [
  'PATCH /api/concert-registrations/registrations/:registrationId',
];
const ROOTS_OF_THE_BAND: ReadonlySet<string> = new Set(
  Object.values(BAND_CHANGE_REQUESTS).map(({ written }) => written),
);

function listRows(name: BandCollectionName): readonly object[] {
  return readBand().collections[name].toArray;
}

async function readSent(request: Request) {
  const text = await request.clone().text();
  const body: unknown = text === '' ? null : JSON.parse(text);
  return { route: `${request.method} ${new URL(request.url).pathname}`, body };
}

function toPattern(route: string): RegExp {
  return new RegExp(`^${route.replaceAll(/:\w+/gu, '[^/]+')}$`, 'u');
}

async function open({ useChange, list }: Case) {
  const client = createIsolatedQueryClient();
  const { result } = renderHook(useChange, {
    wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
      <BandProvider isSendingChanges client={client}>
        {children}
      </BandProvider>
    ),
  });
  await whenBandStarted();
  await waitFor(() => expect(readBand().collections[list].isReady()).toBe(true), OFTEN);
  await waitFor(() => expect(client.isFetching()).toBe(0), OFTEN);
  return result.current;
}

// @FollowsBlueprint test-query-hook
describe('a change of the band', () => {
  let stub: FetchStub;
  let answer = deferred<Response>();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T12:00:00.000Z') });
    answer = deferred<Response>();
    let isWritten = false;
    stub = stubFetch(async (request) => {
      if (request.method !== 'GET') {
        const written = (await answer.promise).clone();
        isWritten = written.ok;
        return written;
      }
      if (isWritten) return await new Promise<never>(() => undefined);
      return jsonResponse(ANSWERS[new URL(request.url).pathname] ?? {});
    });
  });

  afterEach(() => {
    cleanup();
    stub.restore();
    vi.useRealTimers();
  });

  it.each(CASES)(
    '$request on $on shows at once and sends one request',
    async ({ sent, shown, list, ...change }) => {
      const make = await open({ sent, shown, list, ...change });
      const saving = make();
      await waitFor(
        () => expect(stub.calls.some(({ method }) => method !== 'GET')).toBe(true),
        OFTEN,
      );
      expect(listRows(list)).toHaveLength(shown.length);
      for (const row of shown) {
        expect(listRows(list)).toContainEqual(expect.objectContaining(row));
      }
      answer.resolve(jsonResponse({}));
      await act(async () => await saving);
      const writes = stub.calls.filter(({ method }) => method !== 'GET');
      expect(await Promise.all(writes.map(readSent))).toEqual([sent]);
      expect(listRows(list)).toHaveLength(shown.length);
    },
  );

  it.each(CASES)('$request on $on is taken back once refused', async (change) => {
    const make = await open(change);
    const before = [...listRows(change.list)];
    answer.resolve(jsonResponse({ error: 'refused' }, 409));
    await act(async () => {
      await expect(make()).rejects.toMatchObject({ status: 409, body: { error: 'refused' } });
    });
    await waitFor(() => expect(listRows(change.list)).toEqual(before), OFTEN);
  });

  it.each(Object.entries(SEEN_NOW))(
    '%s sent again names as seen what the phone holds then',
    async (request, { change, seen }) => {
      const [anyCase] = CASES;
      if (anyCase === undefined) throw new Error('no case');
      await open(anyCase);
      const requests: BandChangeRequests = BAND_CHANGE_REQUESTS;
      expect(requests[request]?.seeNow?.(change, readBand().collections)).toEqual(seen);
    },
  );

  it('sends a close kept on the disk before it named what its author saw', async () => {
    const input = { songIds: ['song-1'], entryIds: ['entry-3'] };
    answer.resolve(jsonResponse({}));
    await BAND_CHANGE_REQUESTS.closeVote.send({
      mutations: [
        {
          ...SONG_CHANGE,
          collection: 'setlists',
          key: 'set-1',
          original: { status: 'voting' },
          modified: { status: 'locked' },
        },
      ],
      input,
      options: { headers: { [PRAGMA_REQUEST_HEADERS.idempotencyKey]: 'close-1' } },
    });
    expect(await Promise.all(stub.calls.map(readSent))).toEqual([
      { route: 'POST /api/setlists/set-1/close', body: input },
    ]);
  });

  it('plays each request that names again what the phone holds', () => {
    const requests: BandChangeRequests = BAND_CHANGE_REQUESTS;
    const naming = Object.keys(requests).filter((name) => requests[name]?.seeNow !== undefined);
    expect(naming.toSorted()).toEqual(Object.keys(SEEN_NOW).toSorted());
  });

  it('keeps the names that are on the disk of the phones', () => {
    expect(Object.keys(BAND_CHANGE_REQUESTS)).toMatchSnapshot();
  });

  it('has a case for each request', () => {
    expect(new Set(CASES.map(({ request }) => request))).toEqual(
      new Set(Object.keys(BAND_CHANGE_REQUESTS)),
    );
  });

  it('has a request for each kept route of the roots it writes', () => {
    const routes = readKeptRoutes().filter(({ path }) =>
      ROOTS_OF_THE_BAND.has(path.split('/')[2] ?? ''),
    );
    const missing = routes
      .map(({ method, path }) => `${method} ${path}`)
      .filter((route) => !CASES.some(({ sent }) => toPattern(route).test(sent.route)));
    expect(missing.toSorted()).toEqual([...CARRIES_THE_TOKEN_OF_A_VISITOR, ...NO_SCREEN_WRITES_IT]);
  });
});
