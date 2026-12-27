// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { createElement, type JSX, type ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import '@site/i18n/i18n.setup';
import { BandProvider } from '@site/lib/band/band-provider.test-utils';
import { readBand } from '@site/lib/band/band.setup';
import {
  useAddSetlistEntries,
  useReorderSetlist,
  useSetlistEntries,
  useUpdateSetlistEntry,
} from '@site/lib/queries/setlist-entries.queries';
import {
  useConcertAnnouncement,
  useRemoveConcertPoster,
} from '@site/lib/queries/concert-announcement.queries';
import { useSetlistsList } from '@site/lib/queries/setlists.queries';
import { describeItemsSeen } from '@site/lib/queries/setlists.utils';
import { useTasksList, useUpdateTask } from '@site/lib/queries/tasks.queries';
import { useCloseVote, useSetVoteStatus, useVoteBoard } from '@site/lib/queries/voting.queries';
import { readBandRefusals } from '@site/lib/band/told-refusals.store';
import { useCreateSong, useSongsList, useUpdateSong } from '@site/lib/queries/songs.queries';
import { rememberSessionMarker } from '@site/lib/session-marker.adapter';
import { SetlistVotePage } from '@site/routes/setlists/SetlistVotePage';
import {
  type AuthenticatedApp,
  buildAuthenticatedApp,
  DEFAULT_CLIENT_ADDRESS,
  jsonRequest,
  type JsonRequestOptions,
  lambdaEnvironmentFrom,
  readJson,
  TEST_HOST,
} from './auth-utils';
import { testDatabase, truncateAllTables } from './database-utils';

const songSchema = z.object({
  id: z.guid(),
  title: z.string(),
  notes: z.string(),
  tonalityStart: z.string().nullable(),
  charts: z.array(z.object({ text: z.string() })),
});
const songEnvelope = z.object({ song: songSchema });
const setlistEnvelope = z.object({ setlist: z.object({ id: z.guid() }) });
const entryEnvelope = z.object({ entry: z.object({ id: z.guid() }) });
const entryListEnvelope = z.object({
  entries: z.array(z.object({ id: z.guid(), songId: z.guid() })),
});
const boardSchema = z.object({ status: z.string(), targetSongCount: z.number() });
const sessionEnvelope = z.object({ session: z.object({ id: z.guid() }) });
const taskEnvelope = z.object({ task: z.object({ id: z.guid() }) });
const taskListEnvelope = z.object({ tasks: z.array(z.object({ title: z.string() })) });
const posterEnvelope = z.object({ posterS3Key: z.string().nullable() });
const PRESIGNER_ENV = {
  AWS_ACCESS_KEY_ID: 'AKIA-PRAGMA-TEST',
  AWS_SECRET_ACCESS_KEY: 'pragma-secret-long-enough-for-sigv4-signing',
  AWS_REGION: 'eu-west-3',
  UPLOADS_BUCKET: 'pragma-test-uploads',
} as const;
const ANSWER_TIMEOUT_MS = 10_000;
const NO_ISRCS: string[] = [];

function buildChart(text: string) {
  return { kind: 'chordpro' as const, text, instrumentIds: [], label: null };
}

function listEntriesOnPhone() {
  return readBand().collections.setlistEntries.toArray;
}

async function openPhone({ app, cookieHeader, memberId }: AuthenticatedApp) {
  const network = { isCut: false };
  globalThis.fetch = async (input, init) => {
    if (network.isCut) throw new TypeError('Failed to fetch');
    const request =
      input instanceof Request ? input : new Request(new URL(String(input), TEST_HOST), init);
    request.headers.set('cookie', cookieHeader);
    const environment = lambdaEnvironmentFrom(DEFAULT_CLIENT_ADDRESS);
    return await app.request(request, undefined, environment);
  };
  rememberSessionMarker();
  const client = new QueryClient({ defaultOptions: { mutations: { networkMode: 'always' } } });
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element =>
    createElement(BandProvider, { client, memberId, isSendingChanges: true }, children);
  return {
    network,
    wrapper,
    leaveNetwork: () => {
      network.isCut = true;
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    },
    findNetworkAgain: () => {
      network.isCut = false;
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      act(() => void window.dispatchEvent(new Event('online')));
    },
    refresh: async () => await act(async () => await client.invalidateQueries()),
    refusals: () => readBand().refusals.listOf(memberId),
  };
}

// @FollowsBlueprint test-back-e2e
describe('two members at once, one of them with no network (back-e2e)', () => {
  const originalFetch = globalThis.fetch;
  let anna: AuthenticatedApp;
  let boris: AuthenticatedApp;

  async function askAsBoris(path: string, options: JsonRequestOptions = {}): Promise<Response> {
    const response = await jsonRequest(boris.app, path, {
      ...options,
      cookieHeader: boris.cookieHeader,
    });
    expect(response.ok).toBe(true);
    return response;
  }

  async function createSong(title: string): Promise<string> {
    const body = {
      title,
      artist: 'Radiohead',
      status: 'idea',
      charts: [buildChart('[Am]Old')],
      tonalityStart: 'Am',
    };
    const response = await askAsBoris('/api/songs', { method: 'POST', body });
    return (await readJson(response, songEnvelope)).song.id;
  }

  async function readSong(id: string) {
    return (await readJson(await askAsBoris(`/api/songs/${id}`), songEnvelope)).song;
  }

  beforeEach(async () => {
    localStorage.clear();
    await truncateAllTables(testDatabase());
    anna = await buildAuthenticatedApp('Anna');
    boris = await buildAuthenticatedApp('Boris');
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  async function openSongs() {
    const phone = await openPhone(anna);
    const { result } = renderHook(() => ({ list: useSongsList(), update: useUpdateSong() }), {
      wrapper: phone.wrapper,
    });
    await waitFor(() => expect(result.current.list.data?.songs).toHaveLength(1), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    return {
      ...phone,
      screen: () => result.current,
      song: () => result.current.list.data?.songs[0],
    };
  }

  it('keeps the chord one corrected and the key the other changed', async () => {
    const id = await createSong('Creep');
    const phone = await openSongs();
    phone.leaveNetwork();
    act(() =>
      phone.screen().update.mutate({ id, charts: [buildChart('[G]New')], seen: 'as-shown' }),
    );
    await waitFor(() => expect(phone.song()?.charts).toMatchObject([{ text: '[G]New' }]));
    await askAsBoris(`/api/songs/${id}`, { method: 'PUT', body: { tonalityStart: 'G' } });
    expect(await readSong(id)).toMatchObject({ charts: [{ text: '[Am]Old' }] });

    phone.findNetworkAgain();

    const both = { charts: [{ text: '[G]New' }], tonalityStart: 'G' };
    await waitFor(async () => expect(await readSong(id)).toMatchObject(both), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    await waitFor(() => expect(phone.song()).toMatchObject(both), { timeout: ANSWER_TIMEOUT_MS });
    expect(phone.refusals()).toEqual([]);
  });

  it('refuses the later value when both changed the same field, and tells its author', async () => {
    const id = await createSong('Creep');
    const phone = await openSongs();
    phone.leaveNetwork();
    act(() => phone.screen().update.mutate({ id, tonalityStart: 'C', seen: 'as-shown' }));
    await askAsBoris(`/api/songs/${id}`, { method: 'PUT', body: { tonalityStart: 'G' } });

    phone.findNetworkAgain();

    await waitFor(() => expect(phone.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    expect(phone.refusals()[0]).toMatchObject({
      status: 409,
      body: { error: 'change-conflict', fields: ['tonalityStart'] },
      metadata: { things: [{ name: 'Creep' }] },
    });
    expect((await readSong(id)).tonalityStart).toBe('G');
    await waitFor(() => expect(phone.song()?.tonalityStart).toBe('G'), {
      timeout: ANSWER_TIMEOUT_MS,
    });
  });

  it('merges the source tracks a member reordered with no network with one added meanwhile', async () => {
    const [first, second, third] = ['1', '2', '3'].map((deezerTrackId) => ({
      deezerTrackId,
      deezerAlbumId: null,
      title: `Track ${deezerTrackId}`,
      artist: 'Radiohead',
      durationSeconds: 100,
      isrcs: NO_ISRCS,
    }));
    const reordered = [second, first].flatMap((track) => (track === undefined ? [] : [track]));
    const id = await createSong('Mashup');
    await askAsBoris(`/api/songs/${id}`, {
      method: 'PUT',
      body: { sourceTracks: [first, second] },
    });
    const phone = await openSongs();
    phone.leaveNetwork();
    act(() => phone.screen().update.mutate({ id, sourceTracks: reordered, seen: 'as-shown' }));
    await askAsBoris(`/api/songs/${id}`, {
      method: 'PUT',
      body: { sourceTracks: [first, second, third], sourceTracksSeen: ['1', '2'] },
    });

    phone.findNetworkAgain();

    const tracksEnvelope = z.object({
      song: z.object({ sourceTracks: z.array(z.looseObject({ deezerTrackId: z.string() })) }),
    });
    const readTrackIds = async () =>
      (await readJson(await askAsBoris(`/api/songs/${id}`), tracksEnvelope)).song.sourceTracks.map(
        (track) => track.deezerTrackId,
      );
    await waitFor(async () => expect(await readTrackIds()).toEqual(['2', '3', '1']), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    expect(phone.refusals()).toEqual([]);
  });

  async function listSongsOnServer(setlistId: string): Promise<readonly string[]> {
    const response = await askAsBoris(`/api/setlists/${setlistId}/entries`);
    const { entries } = await readJson(response, entryListEnvelope);
    return entries.map(({ songId }) => songId);
  }

  async function createSetlist(isVoting: boolean) {
    const setlistResponse = await askAsBoris('/api/setlists', {
      method: 'POST',
      body: { name: 'Set' },
    });
    const setlistId = (await readJson(setlistResponse, setlistEnvelope)).setlist.id;
    const addSong = async (title: string) => {
      const songId = await createSong(title);
      const body = { songId };
      const response = await askAsBoris(`/api/setlists/${setlistId}/entries`, {
        method: 'POST',
        body,
      });
      return { songId, entryId: (await readJson(response, entryEnvelope)).entry.id };
    };
    const first = await addSong('First');
    const second = await addSong('Second');
    const third = await addSong('Third');
    if (isVoting) {
      const path = `/api/setlists/${setlistId}`;
      await askAsBoris(`${path}/vote-status`, { method: 'PUT', body: { status: 'voting' } });
      await askAsBoris(`${path}/votes/${third.songId}`, { method: 'PUT', body: { points: 3 } });
    }
    return { setlistId, addSong, first, second, third };
  }

  async function openSetlist(isVoting = false) {
    const created = await createSetlist(isVoting);
    const { setlistId } = created;
    const phone = await openPhone(anna);
    const { result } = renderHook(
      () => ({
        list: useSetlistEntries(setlistId),
        setlists: useSetlistsList(),
        reorder: useReorderSetlist(),
        create: useCreateSong(),
        add: useAddSetlistEntries(),
        note: useUpdateSetlistEntry(),
        close: useCloseVote(setlistId),
      }),
      { wrapper: phone.wrapper },
    );
    const songsOnPhone = () => result.current.list.data?.entries.map(({ songId }) => songId);
    await waitFor(() => expect(songsOnPhone()).toHaveLength(3), { timeout: ANSWER_TIMEOUT_MS });
    await waitFor(() => expect(result.current.setlists.data?.setlists).toHaveLength(1), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    const expectOrder = async (songIds: readonly string[]): Promise<void> => {
      await waitFor(async () => expect(await listSongsOnServer(setlistId)).toEqual(songIds), {
        timeout: ANSWER_TIMEOUT_MS,
      });
      await waitFor(() => expect(songsOnPhone()).toEqual(songIds), { timeout: ANSWER_TIMEOUT_MS });
      expect(phone.refusals()).toEqual([]);
    };
    return {
      ...phone,
      ...created,
      expectOrder,
      songsOnPhone,
      closeAsShown: (songIds: readonly string[]) => {
        const { setlistEntries, setlistBreaks } = readBand().collections;
        const rows = { entries: setlistEntries.toArray, breaks: setlistBreaks.toArray };
        const itemsSeen = describeItemsSeen(setlistId, rows);
        act(() => result.current.close.mutate({ songIds, itemsSeen }));
      },
      screen: () => result.current,
    };
  }

  async function openClosingPanel() {
    const created = await createSetlist(true);
    const phone = await openPhone(anna);
    const path = '/setlists/:setlistId/vote';
    const address = `/setlists/${created.setlistId}/vote`;
    const route = createElement(Route, { path, element: createElement(SetlistVotePage) });
    const routes = createElement(Routes, null, route);
    render(createElement(MemoryRouter, { initialEntries: [address] }, routes), {
      wrapper: phone.wrapper,
    });
    const press = async (name: string) =>
      fireEvent.click(await screen.findByRole('button', { name }, { timeout: ANSWER_TIMEOUT_MS }));
    await press('Close the vote');
    await screen.findByRole('button', { name: 'Make this the setlist' });
    return { ...phone, ...created, press };
  }

  it('keeps the new order of one, the song the other added after the one it followed, and the removal', async () => {
    const setlist = await openSetlist();
    const { setlistId, first, second, third } = setlist;
    setlist.leaveNetwork();
    const entryIds = [third, second, first].map(({ entryId }) => entryId);
    act(() => setlist.screen().reorder.mutate({ setlistId, entryIds }));
    await waitFor(() =>
      expect(setlist.songsOnPhone()).toEqual([third.songId, second.songId, first.songId]),
    );
    const added = await setlist.addSong('Added meanwhile');
    await askAsBoris(`/api/setlists/${setlistId}/entries/${second.entryId}`, { method: 'DELETE' });

    setlist.findNetworkAgain();

    await setlist.expectOrder([third.songId, added.songId, first.songId]);
  });

  it('tells the author of a refused order the name of the setlist, and leaves the order of the other', async () => {
    const setlist = await openSetlist();
    const { setlistId, first, second, third } = setlist;
    setlist.leaveNetwork();
    const entryIds = [third, second, first].map(({ entryId }) => entryId);
    act(() => setlist.screen().reorder.mutate({ setlistId, entryIds }));
    await askAsBoris(`/api/setlists/${setlistId}/reorder`, {
      method: 'PUT',
      body: { entryIds: [second, first, third].map(({ entryId }) => entryId) },
    });

    setlist.findNetworkAgain();

    await waitFor(() => expect(setlist.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    expect(setlist.refusals()[0]).toMatchObject({
      status: 409,
      body: { error: 'change-conflict', fields: ['order'] },
      metadata: { things: [{ collection: 'setlists', key: setlistId, name: 'Set' }] },
    });
    expect(readBandRefusals()).toMatchObject([{ name: 'Set' }]);
    expect(await listSongsOnServer(setlistId)).toEqual([second.songId, first.songId, third.songId]);
  });

  it('refuses a change sent again over what a third member wrote since, and tells its author again', async () => {
    const chloe = await buildAuthenticatedApp('Chloe');
    const id = await createSong('Creep');
    const phone = await openSongs();
    phone.leaveNetwork();
    act(() => phone.screen().update.mutate({ id, tonalityStart: 'C', seen: 'as-shown' }));
    await askAsBoris(`/api/songs/${id}`, { method: 'PUT', body: { tonalityStart: 'G' } });
    phone.findNetworkAgain();
    await waitFor(() => expect(phone.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    await waitFor(() => expect(phone.song()?.tonalityStart).toBe('G'), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    const [refused] = phone.refusals();
    if (refused === undefined) throw new Error('nothing was refused');
    const third = await jsonRequest(chloe.app, `/api/songs/${id}`, {
      method: 'PUT',
      body: { tonalityStart: 'D', seen: { tonalityStart: 'G' } },
      cookieHeader: chloe.cookieHeader,
    });
    expect(third.status).toBe(200);

    act(
      () =>
        void readBand()
          .changes.sendAgain(refused)
          .answered.catch(() => undefined),
    );

    await waitFor(() => expect(phone.refusals().map(({ key }) => key)).not.toContain(refused.key), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    await waitFor(() => expect(phone.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    expect(phone.refusals()[0]).toMatchObject({
      status: 409,
      body: { error: 'change-conflict', fields: ['tonalityStart'] },
      metadata: { things: [{ name: 'Creep' }] },
    });
    expect((await readSong(id)).tonalityStart).toBe('D');
  });

  async function openPoster() {
    for (const [name, value] of Object.entries(PRESIGNER_ENV)) vi.stubEnv(name, value);
    const concert = {
      kind: 'concert',
      date: '2099-03-01T19:00:00Z',
      venue: 'Truskel',
      capacity: 9,
    };
    const created = await askAsBoris('/api/sessions', { method: 'POST', body: concert });
    const sessionId = (await readJson(created, sessionEnvelope)).session.id;
    const path = `/api/concert-registrations/concerts/${sessionId}/announcement`;
    const seenKey = `poster/${sessionId}/seen.png`;
    const otherKey = `poster/${sessionId}/other.png`;
    await askAsBoris(path, { method: 'PATCH', body: { posterS3Key: seenKey } });
    const phone = await openPhone(anna);
    const { result } = renderHook(
      () => ({ shown: useConcertAnnouncement(sessionId), remove: useRemoveConcertPoster() }),
      { wrapper: phone.wrapper },
    );
    await waitFor(() => expect(result.current.shown.data?.posterS3Key).toBe(seenKey), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    return {
      ...phone,
      otherKey,
      remove: () => result.current.remove,
      removeOnPhone: { sessionId },
      replaceAsBoris: async () =>
        await jsonRequest(boris.app, path, {
          method: 'PATCH',
          body: { posterS3Key: otherKey, seen: { posterS3Key: seenKey } },
          cookieHeader: boris.cookieHeader,
        }),
      readPosterKey: async () =>
        (await readJson(await askAsBoris(path), posterEnvelope)).posterS3Key,
    };
  }

  it('refuses the later of two changes of one poster, whichever arrives first, and tells its author', async () => {
    const poster = await openPoster();
    poster.leaveNetwork();
    act(() => poster.remove().mutate(poster.removeOnPhone));
    const earlier = await poster.replaceAsBoris();
    poster.findNetworkAgain();

    await waitFor(() => expect(poster.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    expect(earlier.status).toBe(200);
    expect(poster.refusals()[0]).toMatchObject({
      status: 409,
      body: { error: 'change-conflict', fields: ['posterS3Key'] },
    });
    expect(await poster.readPosterKey()).toBe(poster.otherKey);
    cleanup();

    const phoneFirst = await openPoster();
    await act(async () => await phoneFirst.remove().mutateAsync(phoneFirst.removeOnPhone));
    const later = await phoneFirst.replaceAsBoris();

    expect(later.status).toBe(409);
    expect(await later.json()).toEqual({ error: 'change-conflict', fields: ['posterS3Key'] });
    expect(await phoneFirst.readPosterKey()).toBeNull();
  });

  async function openTask(title: string) {
    const created = await askAsBoris('/api/tasks', { method: 'POST', body: { title } });
    const { id } = (await readJson(created, taskEnvelope)).task;
    const phone = await openPhone(anna);
    const { result } = renderHook(() => ({ list: useTasksList(), update: useUpdateTask() }), {
      wrapper: phone.wrapper,
    });
    const expectTitleOnPhone = async (shown: string) =>
      await waitFor(
        () => expect(result.current.list.data?.tasks.map((task) => task.title)).toEqual([shown]),
        { timeout: ANSWER_TIMEOUT_MS },
      );
    await expectTitleOnPhone(title);
    return { id, phone, update: () => result.current.update, expectTitleOnPhone };
  }

  it('refuses the later title of a task kept with no network, and tells its author what they typed', async () => {
    const { id, phone, update, expectTitleOnPhone } = await openTask('Rent a van');
    phone.leaveNetwork();
    act(() => update().mutate({ id, title: 'Rent a truck', notes: 'Ask Leo', seen: 'as-shown' }));
    await askAsBoris(`/api/tasks/${id}`, { method: 'PUT', body: { title: 'Borrow a van' } });

    phone.findNetworkAgain();

    await waitFor(() => expect(phone.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    expect(phone.refusals()[0]).toMatchObject({
      status: 409,
      body: { error: 'change-conflict', fields: ['title'] },
    });
    expect(readBandRefusals()).toMatchObject([
      { name: 'Rent a van', typedTexts: ['Rent a truck', 'Ask Leo'] },
    ]);
    await expectTitleOnPhone('Borrow a van');
  });

  it('refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that', async () => {
    const chloe = await buildAuthenticatedApp('Chloe');
    const { id, phone, update, expectTitleOnPhone } = await openTask('Rent a van');
    const path = `/api/tasks/${id}`;
    const readTitles = async () =>
      (await readJson(await askAsBoris('/api/tasks'), taskListEnvelope)).tasks.map(
        ({ title }) => title,
      );
    const sendRefusedAgain = async () => {
      const [refused, ...others] = phone.refusals();
      if (refused === undefined) throw new Error('nothing was refused');
      expect(others).toEqual([]);
      await act(
        async () =>
          await readBand()
            .changes.sendAgain(refused)
            .answered.catch(() => undefined),
      );
      return refused.key;
    };
    phone.leaveNetwork();
    act(() => update().mutate({ id, title: 'Rent a truck', seen: 'as-shown' }));
    await askAsBoris(path, { method: 'PUT', body: { title: 'Borrow a van' } });
    phone.findNetworkAgain();
    await waitFor(() => expect(phone.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    await expectTitleOnPhone('Borrow a van');
    const third = await jsonRequest(chloe.app, path, {
      method: 'PUT',
      body: { title: 'Hire a van', seen: { title: 'Borrow a van' } },
      cookieHeader: chloe.cookieHeader,
    });
    expect(third.status).toBe(200);

    const firstKey = await sendRefusedAgain();

    await waitFor(() => expect(phone.refusals().map(({ key }) => key)).not.toContain(firstKey), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    await waitFor(() => expect(phone.refusals()).toHaveLength(1), { timeout: ANSWER_TIMEOUT_MS });
    expect(phone.refusals()[0]).toMatchObject({
      status: 409,
      body: { error: 'change-conflict', fields: ['title'] },
    });
    expect(await readTitles()).toEqual(['Hire a van']);
    await expectTitleOnPhone('Hire a van');

    await sendRefusedAgain();

    await waitFor(async () => expect(await readTitles()).toEqual(['Rent a truck']), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    expect(phone.refusals()).toEqual([]);
  });

  it('keeps the song one created then added, both with no network, and the new order of the other', async () => {
    const setlist = await openSetlist();
    const { setlistId, first, second, third } = setlist;
    const songId = crypto.randomUUID();
    const song = { id: songId, title: 'Created', artist: 'Radiohead', status: 'idea' as const };
    setlist.leaveNetwork();
    const batch = { id: crypto.randomUUID(), setlistId, songIds: [songId] };
    act(() => {
      setlist.screen().create.mutate(song);
      setlist.screen().add.mutate(batch);
    });
    await waitFor(() => expect(setlist.songsOnPhone()).toHaveLength(4));
    const entryIds = [third, second, first].map(({ entryId }) => entryId);
    await askAsBoris(`/api/setlists/${setlistId}/reorder`, { method: 'PUT', body: { entryIds } });

    setlist.findNetworkAgain();

    await setlist.expectOrder([third.songId, second.songId, first.songId, songId]);
  });

  it('keeps the vote one closed and the number of songs the other changed', async () => {
    const created = await askAsBoris('/api/setlists', { method: 'POST', body: { name: 'Set' } });
    const setlistId = (await readJson(created, setlistEnvelope)).setlist.id;
    const songId = await createSong('Creep');
    const path = `/api/setlists/${setlistId}`;
    const opening = { status: 'voting', targetSongCount: 8 };
    await askAsBoris(`${path}/vote-status`, { method: 'PUT', body: opening });
    await askAsBoris(`${path}/votes/${songId}`, { method: 'PUT', body: { points: 3 } });
    const phone = await openPhone(anna);
    const { result } = renderHook(
      () => ({ board: useVoteBoard(setlistId), change: useSetVoteStatus(setlistId) }),
      { wrapper: phone.wrapper },
    );
    const boardOnPhone = () => result.current.board.data;
    await waitFor(() => expect(boardOnPhone()).toMatchObject(opening), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    phone.leaveNetwork();
    act(() =>
      result.current.change.mutate({ status: 'voting', targetSongCount: 10, seen: 'as-shown' }),
    );
    await waitFor(() => expect(boardOnPhone()?.targetSongCount).toBe(10));
    await askAsBoris(`${path}/close`, { method: 'POST', body: { songIds: [songId] } });

    phone.findNetworkAgain();

    const both = { status: 'locked', targetSongCount: 10 };
    await waitFor(
      async () =>
        expect(await readJson(await askAsBoris(`${path}/votes`), boardSchema)).toEqual(both),
      { timeout: ANSWER_TIMEOUT_MS },
    );
    await waitFor(() => expect(boardOnPhone()).toMatchObject(both), { timeout: ANSWER_TIMEOUT_MS });
    expect(phone.refusals()).toEqual([]);
  });

  it('keeps the song the other added while the vote was closed with no network, after the songs kept', async () => {
    const setlist = await openSetlist(true);
    const { third } = setlist;
    setlist.leaveNetwork();
    setlist.closeAsShown([third.songId]);
    await waitFor(() => expect(setlist.songsOnPhone()).toEqual([third.songId]));
    const added = await setlist.addSong('Added meanwhile');

    setlist.findNetworkAgain();

    await setlist.expectOrder([third.songId, added.songId]);
  });

  it('refuses a vote closed with no network over a note the other wrote since, and tells its author', async () => {
    const setlist = await openSetlist(true);
    const { setlistId, first, second, third } = setlist;
    const songIds = [first, second, third].map(({ songId }) => songId);
    setlist.leaveNetwork();
    setlist.closeAsShown([third.songId]);
    await waitFor(() => expect(setlist.songsOnPhone()).toEqual([third.songId]));
    await askAsBoris(`/api/setlists/${setlistId}/entries/${first.entryId}`, {
      method: 'PUT',
      body: { notes: 'Slow' },
    });

    setlist.findNetworkAgain();

    await waitFor(() => expect(readBandRefusals()).toMatchObject([{ name: 'Set' }]), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    expect(setlist.refusals()).toMatchObject([
      { status: 409, body: { error: 'change-conflict', fields: ['notes'] } },
    ]);
    expect(await listSongsOnServer(setlistId)).toEqual(songIds);
    await waitFor(() => expect(setlist.songsOnPhone()).toEqual(songIds));
  });

  it('keeps the song the other added while the closing panel was open, once the phone has read it', async () => {
    const closing = await openClosingPanel();
    const { setlistId, third } = closing;
    const added = await closing.addSong('Added meanwhile');
    await closing.refresh();
    expect(listEntriesOnPhone().map(({ songId }) => songId)).toContain(added.songId);

    await closing.press('Make this the setlist');

    const kept = [third.songId, added.songId];
    await waitFor(async () => expect(await listSongsOnServer(setlistId)).toEqual(kept), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    expect(closing.refusals()).toEqual([]);
  });

  it('refuses a close over a note the other wrote while the closing panel was open, then takes it once the panel is opened again', async () => {
    const closing = await openClosingPanel();
    const { setlistId, first, second, third } = closing;
    await askAsBoris(`/api/setlists/${setlistId}/entries/${first.entryId}`, {
      method: 'PUT',
      body: { notes: 'Slow' },
    });
    await closing.refresh();
    expect(listEntriesOnPhone().map(({ notes }) => notes)).toContain('Slow');

    await closing.press('Make this the setlist');

    await waitFor(
      () =>
        expect(closing.refusals()).toMatchObject([
          { status: 409, body: { error: 'change-conflict', fields: ['notes'] } },
        ]),
      { timeout: ANSWER_TIMEOUT_MS },
    );
    const untouched = [first, second, third].map(({ songId }) => songId);
    expect(await listSongsOnServer(setlistId)).toEqual(untouched);

    await closing.press('Close the vote');
    await closing.press('Make this the setlist');

    await waitFor(async () => expect(await listSongsOnServer(setlistId)).toEqual([third.songId]), {
      timeout: ANSWER_TIMEOUT_MS,
    });
  });

  it('says once that the song was deleted, with the note typed on it', async () => {
    const setlist = await openSetlist();
    const { setlistId, first, second, third } = setlist;
    setlist.leaveNetwork();
    const { entryId } = second;
    act(() =>
      setlist
        .screen()
        .note.mutate({ setlistId, entryId, notes: 'Slower tonight', seen: 'as-shown' }),
    );
    await askAsBoris(`/api/songs/${second.songId}`, { method: 'DELETE' });

    setlist.findNetworkAgain();

    const told = { deleted: { name: 'Second' }, typedTexts: ['Slower tonight'] };
    await waitFor(() => expect(readBandRefusals()).toMatchObject([told]), {
      timeout: ANSWER_TIMEOUT_MS,
    });
    expect(setlist.songsOnPhone()).toEqual([first.songId, third.songId]);
  });
});
