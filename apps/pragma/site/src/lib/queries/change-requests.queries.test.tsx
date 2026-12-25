// @vitest-environment jsdom
import type { BandCollectionName } from '@domain/read-group.core';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listKeptRoutes } from '../../../../test/kept-routes-utils';
import { BandProvider } from '../band/band-provider.test-utils';
import { whenBandStarted } from '../band/band-start.test-utils';
import { readBand } from '../band/band.setup';
import { EMPTY_BAND_ANSWERS } from '../band/fake-band-server.test-utils';
import { BAND_CHANGE_REQUESTS, type BandChangeName } from './change-requests.queries';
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
import { useSaveTransitionComment } from './transitions.queries';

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
  createdAt: '2026-10-01T00:00:00.000Z',
};
const HOME_FEED = { id: 'feed-1', label: 'home' };
const WORK_FEED = { id: 'feed-2', label: 'work' };

const ANSWERS: Readonly<Record<string, object>> = {
  ...EMPTY_BAND_ANSWERS,
  '/api/songs': { songs: [SONG] },
  '/api/instruments': { instruments: [BASS, DRUMS] },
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
        });
    },
    list: 'songs',
    sent: { route: 'PUT /api/songs/song-1', body: { artist: 'John Coltrane' } },
    shown: [{ ...SONG, artist: 'John Coltrane' }],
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
      return () => mutateAsync({ id: 'bass', name: 'Fretless', family: 'harmonic', icon: 'bass' });
    },
    list: 'instruments',
    sent: { route: 'PUT /api/instruments/bass', body: { name: 'Fretless' } },
    shown: [{ ...BASS, name: 'Fretless' }, DRUMS],
  },
  {
    request: 'reorderInstruments',
    on: 'two instruments',
    useChange: () => {
      const { mutateAsync } = useReorderInstruments();
      return () => mutateAsync({ instrumentIds: ['drums', 'bass'] });
    },
    list: 'instruments',
    sent: { route: 'PUT /api/instruments/order', body: { instrumentIds: ['drums', 'bass'] } },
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
      return () => mutateAsync({ id: ADA, firstName: 'Ada', color: '#999999' });
    },
    list: 'members',
    sent: { route: `PUT /api/members/${ADA}`, body: { color: '#999999' } },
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
    sent: { route: `PUT /api/members/${ADA}/instruments`, body: { instrumentIds: ['drums'] } },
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
      body: { memberId: ADA, instrumentId: 'bass', score: 9 },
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
      body: { memberId: BOB, instrumentId: 'drums', score: 4 },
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
      return () => mutateAsync({ a: 'song-1', b: 'song-2', comment: 'Fast' });
    },
    list: 'transitionNotes',
    sent: { route: 'PUT /api/transition-comments/song-1/song-2', body: { comment: 'Fast' } },
    shown: [{ songAId: 'song-1', songBId: 'song-2', comment: 'Fast' }],
  },
  {
    request: 'saveTransitionNote',
    on: 'the first note of the other way round',
    useChange: () => {
      const { mutateAsync } = useSaveTransitionComment();
      return () => mutateAsync({ a: 'song-2', b: 'song-1', comment: 'Wait' });
    },
    list: 'transitionNotes',
    sent: { route: 'PUT /api/transition-comments/song-2/song-1', body: { comment: 'Wait' } },
    shown: [{ comment: 'Slow' }, { songAId: 'song-2', songBId: 'song-1', comment: 'Wait' }],
  },
  {
    request: 'saveContactDetails',
    on: 'the address, beside a phone number left as it was',
    useChange: () => {
      const { mutateAsync } = useSaveContactDetails();
      return () => mutateAsync({ phone: '+331', email: 'ada@x.org' });
    },
    list: 'me',
    sent: { route: 'PUT /api/me/contact', body: { email: 'ada@x.org' } },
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
];

const NO_SCREEN_WRITES_IT = ['PUT /api/mastery/overrides'];
const LEFT_TO_THE_ACCOUNT = ['PATCH /api/me/passkeys/:passkeyId'];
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
  await waitFor(() => expect(readBand().collections[list].isReady()).toBe(true));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  return result.current;
}

// @FollowsBlueprint test-query-hook
describe('a change of the band', () => {
  let stub: FetchStub;
  let answer = deferred<Response>();

  beforeEach(() => {
    answer = deferred<Response>();
    stub = stubFetch(async (request) => {
      if (request.method !== 'GET') return (await answer.promise).clone();
      return jsonResponse(ANSWERS[new URL(request.url).pathname] ?? {});
    });
  });

  afterEach(() => {
    cleanup();
    stub.restore();
  });

  it.each(CASES)(
    '$request on $on shows at once and sends one request',
    async ({ sent, shown, list, ...change }) => {
      const make = await open({ sent, shown, list, ...change });
      const saving = make();
      await waitFor(() => expect(stub.calls.some(({ method }) => method !== 'GET')).toBe(true));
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
    await waitFor(() => expect(listRows(change.list)).toEqual(before));
  });

  it('keeps the names that are on the disk of the phones', () => {
    expect(Object.keys(BAND_CHANGE_REQUESTS)).toMatchSnapshot();
  });

  it('has a case for each request', () => {
    expect(new Set(CASES.map(({ request }) => request))).toEqual(
      new Set(Object.keys(BAND_CHANGE_REQUESTS)),
    );
  });

  it('has a request for each kept route of the roots it writes', async () => {
    const routes = (await listKeptRoutes()).filter(({ path }) =>
      ROOTS_OF_THE_BAND.has(path.split('/')[2] ?? ''),
    );
    const missing = routes
      .map(({ method, path }) => `${method} ${path}`)
      .filter((route) => !CASES.some(({ sent }) => toPattern(route).test(sent.route)));
    expect(missing.toSorted()).toEqual([...LEFT_TO_THE_ACCOUNT, ...NO_SCREEN_WRITES_IT]);
  });
});
