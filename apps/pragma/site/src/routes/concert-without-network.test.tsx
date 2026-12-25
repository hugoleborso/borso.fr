// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import {
  PersistQueryClientProvider,
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { bandRowsStorage } from '../lib/band/band-rows.adapter';
import { bandListKey } from '../lib/band/band-lists.core';
import { startBand, startSessionBand, stopBand } from '../lib/band/band.setup';
import { EMPTY_BAND_ANSWERS } from '../lib/band/fake-band-server.test-utils';
import { createFakeRecordDatabase } from '../lib/fake-record-database.test-utils';
import { authKeys } from '../lib/queries/auth.queries';
import { startOutbox } from '../lib/outbox.setup';
import { useOfflineReading } from '../lib/queries/offline-reading.queries';
import { type FetchStub, jsonResponse, stubFetch } from '../lib/queries/queries.test-utils';
import { queryCachePersistOptions, queryClient } from '../lib/query-client.setup';
import { rememberSessionMarker, rememberSessionMember } from '../lib/session-marker.adapter';
import { SessionDetailPage } from './sessions/SessionDetailPage';
import { SessionGearPage } from './sessions/SessionGearPage';
import { SetlistEditorPage } from './setlists/SetlistEditorPage';
import { SetlistScenePage } from './setlists/SetlistScenePage';

const SAVED_CACHE_KEY = 'pragma.query-cache';
const MEMBER_ID = 'member-1';
const CONCERT = {
  id: 'concert-1',
  kind: 'concert',
  date: '2099-12-17T19:30:00.000Z',
  venue: 'Punk Paradise',
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};
const SETLIST = {
  id: 'setlist-1',
  name: 'The evening',
  kind: null,
  status: 'locked',
  sessionIds: [CONCERT.id],
};

function buildSong(id: string, title: string) {
  return {
    id,
    title,
    artist: 'A band',
    status: 'ready',
    links: [],
    charts: [{ kind: 'chordpro', text: `[Am]Words of ${title}`, instrumentIds: [], label: null }],
    tonalityStart: null,
    tonalityEnd: null,
    baseEnergy: null,
    defaultLineup: { 'member-1': ['bass'] },
    tags: [],
    structureNotes: '',
    gimmickNotes: '',
    notes: '',
  };
}

function buildEntry(id: string, songId: string, position: number) {
  return {
    id,
    setlistId: SETLIST.id,
    songId,
    position,
    energy: null,
    lineupOverride: position === 0 ? null : { 'member-1': ['guitar'] },
    keyOverride: null,
    capo: null,
    notes: '',
  };
}

const ANSWERS: Readonly<Record<string, unknown>> = {
  ...EMPTY_BAND_ANSWERS,
  '/api/me': { memberId: 'member-1', firstName: 'Anna', instrumentIds: ['bass'] },
  '/api/members': { members: [{ id: 'member-1', firstName: 'Anna', color: '#112233' }] },
  '/api/instruments': {
    instruments: [
      { id: 'bass', name: 'Bass', icon: 'bass', family: 'harmonic', defaultCount: 1, position: 0 },
      {
        id: 'guitar',
        name: 'Guitar',
        icon: 'guitar',
        family: 'harmonic',
        defaultCount: 1,
        position: 1,
      },
    ],
  },
  '/api/songs': { songs: [buildSong('song-1', 'Take Me Out'), buildSong('song-2', 'Maniac')] },
  '/api/transition-comments': {
    comments: [{ songAId: 'song-1', songBId: 'song-2', comment: 'Straight into it' }],
  },
  '/api/sessions': { sessions: [CONCERT] },
  '/api/sessions/concert-1': { session: CONCERT },
  '/api/gear-items/concert-1': { items: [], copySource: null },
  '/api/setlists/by-session/concert-1': { setlists: [SETLIST] },
  '/api/tasks': { tasks: [] },
  '/api/setlists': { setlists: [SETLIST] },
  '/api/setlists/setlist-1': { setlist: SETLIST },
  '/api/setlists/setlist-1/entries': {
    entries: [buildEntry('entry-1', 'song-1', 0), buildEntry('entry-2', 'song-2', 1)],
  },
  '/api/setlists/setlist-1/breaks': { breaks: [] },
  '/api/concert-registrations/concerts/concert-1/registrations': { registrations: [] },
};
const EARLIER_READS = [
  { queryKey: ['songs', 'list'], path: '/api/songs' },
  { queryKey: ['members', 'list'], path: '/api/members' },
  { queryKey: ['instruments', 'list'], path: '/api/instruments' },
  { queryKey: ['transition-comments', 'list'], path: '/api/transition-comments' },
  { queryKey: ['me', 'profile'], path: '/api/me' },
];

const network: { stub: FetchStub | null } = { stub: null };

function answerFromServer(request: Request): Promise<Response> {
  return Promise.resolve(jsonResponse(ANSWERS[new URL(request.url).pathname]));
}

function OpenApp(): null {
  useOfflineReading();
  return null;
}

async function openAppAtHome(): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await startBand(queryClient, MEMBER_ID);
  const app = render(
    <QueryClientProvider client={queryClient}>
      <OpenApp />
    </QueryClientProvider>,
  );
  await act(() => vi.advanceTimersByTimeAsync(5_000));
  app.unmount();
  vi.useRealTimers();
}

async function closeAndOpenAgain(build?: string): Promise<void> {
  await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
  stopBand();
  queryClient.clear();
  const saved = (await bandRowsStorage.getItem(SAVED_CACHE_KEY)) ?? '';
  const kept =
    build === undefined ? saved : saved.replace('"buster":"test"', `"buster":"${build}"`);
  await bandRowsStorage.setItem(SAVED_CACHE_KEY, kept);
  await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });
}

async function openNewVersionOverEarlierCopy(): Promise<void> {
  for (const name of BAND_COLLECTION_NAMES) {
    queryClient.removeQueries({ queryKey: bandListKey(name) });
  }
  for (const { queryKey, path } of EARLIER_READS) queryClient.setQueryData(queryKey, ANSWERS[path]);
  await persistQueryClientSave({ queryClient, ...queryCachePersistOptions });
  stopBand();
  queryClient.clear();
  const saved = (await bandRowsStorage.getItem(SAVED_CACHE_KEY)) ?? '';
  await bandRowsStorage.removeItem(SAVED_CACHE_KEY);
  localStorage.setItem(SAVED_CACHE_KEY, saved.replace('"buster":"test"', '"buster":"earlier"'));
  await persistQueryClientRestore({ queryClient, ...queryCachePersistOptions });
}

async function show(path: string): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await startBand(queryClient, MEMBER_ID);
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/setlists/:setlistId/scene" element={<SetlistScenePage />} />
          <Route path="/setlists/:setlistId" element={<SetlistEditorPage />} />
          <Route path="/sessions/:sessionId" element={<SessionDetailPage />} />
          <Route path="/sessions/:sessionId/gear" element={<SessionGearPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  vi.useRealTimers();
}

function listReadsWithNothingToShow(): string[] {
  return queryClient
    .getQueryCache()
    .findAll({ type: 'active' })
    .flatMap((query) => (query.state.data === undefined ? [query.queryHash] : []));
}

// @FollowsBlueprint test-query-hook
describe('an evening at a concert with no network', () => {
  beforeAll(async () => {
    vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
    await bandRowsStorage.getItem(SAVED_CACHE_KEY);
    vi.unstubAllGlobals();
  });

  beforeEach(async () => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: function showModal(this: HTMLDialogElement): void {
        this.setAttribute('open', '');
      },
    });
    localStorage.clear();
    rememberSessionMarker();
    rememberSessionMember(MEMBER_ID);
    network.stub = stubFetch(answerFromServer);
    queryClient.setQueryData(authKeys.session(), { authenticated: true });
    await openAppAtHome();
    network.stub.restore();
    network.stub = stubFetch(() => Promise.reject(new TypeError('network')));
  });

  afterEach(() => {
    cleanup();
    stopBand();
    network.stub?.restore();
    queryClient.clear();
    localStorage.clear();
    vi.useRealTimers();
  });

  it.each([
    ['after opening the app again', undefined],
    ['after a new version of the app came out that day', 'yesterday'],
  ])(
    'shows the stage with the note and the players of the next transition, %s',
    async (_c, build) => {
      await closeAndOpenAgain(build);
      await show('/setlists/setlist-1/scene');

      expect(screen.getByRole('heading', { name: 'Take Me Out' })).toBeTruthy();
      expect(document.body.textContent).toContain('Words of Take Me Out');
      expect(document.body.textContent).toContain('Straight into it');
      expect(document.body.innerHTML).toContain('Anna');
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
      expect(screen.getByRole('heading', { name: 'Maniac' })).toBeTruthy();
    },
  );

  it('shows the setlist at the first opening of the version that moves the copy to another place', async () => {
    await openNewVersionOverEarlierCopy();
    expect(localStorage.getItem(SAVED_CACHE_KEY)).toBeNull();
    expect(queryClient.getQueryData(bandListKey('setlistEntries'))).toMatchObject({
      rows: [{ id: 'entry-1' }, { id: 'entry-2' }],
      onlyOf: ['setlist-1'],
    });
    await show('/setlists/setlist-1');
    expect(document.body.textContent).toContain('Maniac');
    cleanup();
    await closeAndOpenAgain();
    await show('/setlists/setlist-1');
    expect(document.body.textContent).toContain('Maniac');
  });

  it('still shows the setlist when the app is opened a third time, after reads the network cut', async () => {
    await closeAndOpenAgain('yesterday');
    await show('/setlists/setlist-1');
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .some(({ state }) => state.status === 'error'),
    ).toBe(true);
    cleanup();
    await closeAndOpenAgain();
    await show('/setlists/setlist-1');

    expect(document.body.textContent).toContain('Maniac');
    expect(document.body.textContent).toContain('Straight into it');
  });

  it.each([
    '/setlists/setlist-1/scene',
    '/setlists/setlist-1',
    '/sessions/concert-1',
    '/sessions/concert-1?view=tasks',
    '/sessions/concert-1/gear',
  ])('%s asks for nothing the phone does not hold', async (path) => {
    await closeAndOpenAgain();
    await show(path);

    expect(listReadsWithNothingToShow()).toEqual([]);
  });

  it('opens the note of a transition, ready to be changed', async () => {
    await closeAndOpenAgain();
    await show('/setlists/setlist-1');
    expect(screen.getByText('Straight into it')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit the transition note' }));

    expect(screen.getByRole('textbox')).toHaveProperty('value', 'Straight into it');
    expect(listReadsWithNothingToShow()).toEqual([]);
  });

  it('reads everything again when the app opens on a copy saved a moment ago', async () => {
    await closeAndOpenAgain();
    queryClient.clear();
    network.stub?.restore();
    const reads = stubFetch(answerFromServer);
    network.stub = reads;
    startOutbox();
    render(
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={queryCachePersistOptions}
        onSuccess={() => startSessionBand(queryClient)}
      >
        <OpenApp />
      </PersistQueryClientProvider>,
    );

    await vi.waitFor(() => {
      const paths = new Set(reads.calls.map((request) => new URL(request.url).pathname));
      expect([...paths].toSorted()).toEqual(Object.keys(ANSWERS).toSorted());
    });
  });
});
