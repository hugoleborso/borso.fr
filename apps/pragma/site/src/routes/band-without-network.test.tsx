// @vitest-environment jsdom
import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import { dehydrate, hashKey, QueryClientProvider } from '@tanstack/react-query';
import {
  type PersistedClient,
  PersistQueryClientProvider,
} from '@tanstack/react-query-persist-client';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { passTime, passTimeUntil, startFakeClock } from '../fake-clock.test-utils';
import { i18next } from '../i18n/i18n.setup';
import { bandRowsStorage } from '../lib/band/band-rows.adapter';
import { bandListKey, fillFieldsAddedSince, readBandListName } from '../lib/band/band-lists.core';
import {
  changeBand,
  readBand,
  readBandStatus,
  startSessionBand,
  stopBand,
} from '../lib/band/band.setup';
import { EMPTY_BAND_ANSWERS } from '../lib/band/fake-band-server.test-utils';
import { createFakeRecordDatabase } from '../lib/fake-record-database.test-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../lib/queries/queries.test-utils';
import { queryCachePersistOptions, queryClient } from '../lib/query-client.setup';
import { PERSISTED_CACHE_KEY } from '../lib/recovery.adapter';
import { rememberSessionMarker, rememberSessionMember } from '../lib/session-marker.adapter';
import {
  ADA,
  CONCERT,
  CONCERT_SETLIST,
  listShownTexts,
  listSignedInAddresses,
  PRACTICE_SETLIST,
  readBody,
  stubBrowserMissingFromJsdom,
} from '../one-missing-read.test-utils';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_UNTIL_THE_CONCERT_IS_PAST = 8;
const DISK_WAIT = { longestMs: 5_000 } as const;
const SETTLE_TURNS = 200;
const QUIET_TURNS = 3;
const FRIEND_ADDRESS = 'grace@example.com';
const STAGE_ADDRESS = `/setlists/${CONCERT_SETLIST}/scene`;
const SETLIST_ADDRESS = `/setlists/${CONCERT_SETLIST}`;
const REGISTRATIONS_PATH = `/api/concert-registrations/concerts/${CONCERT}/registrations`;

const ADDRESSES_ASKING_THE_SERVER: ReadonlySet<string> = new Set([
  '/oauth/consent',
  '/sessions/slots',
]);
const ADDRESSES = listSignedInAddresses().filter(
  (address) => !ADDRESSES_ASKING_THE_SERVER.has(address),
);
const LEAVES_WITH_THE_NETWORK: ReadonlySet<string> = new Set([
  i18next.t('audience.panelIdle'),
  i18next.t('gear.stage.loading'),
  i18next.t('catalog.fullScreen'),
]);

const READ_FAILED = i18next.t('common.readFailed');
const SETLIST_GONE = i18next.t('setlist.notFound');
const SAID_WHEN_GONE: ReadonlySet<string> = new Set([
  SETLIST_GONE,
  i18next.t('catalog.songNotFound'),
  i18next.t('sessions.sessionNotFound'),
  i18next.t('sketch.notFound'),
]);
const PAGES_OF_A_ROW = [
  '/catalog/:songId',
  '/catalog/:songId/edit',
  '/catalog/:songId/scene',
  '/sessions/:sessionId',
  '/sessions/:sessionId/setlist',
  '/sessions/:sessionId/practice',
  '/sessions/:sessionId/audience',
  '/sessions/:sessionId/gear',
  '/setlists/:setlistId',
  '/setlists/:setlistId/order',
  '/setlists/:setlistId/vote',
  '/setlists/:setlistId/audience',
  '/setlists/:setlistId/scene',
  '/compos/:compositionId/sketch',
];

type ShownByView = ReadonlyMap<string, readonly string[]>;

const phone: { network: FetchStub | null; diskAfterSignIn: string } = {
  network: null,
  diskAfterSignIn: '',
};

function answerFromServer(request: Request): Promise<Response> {
  if (request.method !== 'GET') return Promise.resolve(jsonResponse({ memberId: ADA }));
  const body = readBody(new URL(request.url).pathname);
  return Promise.resolve(body === undefined ? jsonResponse({}, 404) : jsonResponse(body));
}

function connect(): FetchStub {
  phone.network?.restore();
  phone.network = stubFetch(answerFromServer);
  return phone.network;
}

function cutNetwork(): void {
  phone.network?.restore();
  phone.network = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
}

async function readDisk(): Promise<string> {
  return (await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)) ?? '';
}

async function writeDisk(text: string): Promise<void> {
  await bandRowsStorage.setItem(PERSISTED_CACHE_KEY, text);
}

function listKeptCollections(disk: string): readonly string[] {
  if (disk === '') return [];
  const { clientState }: PersistedClient = JSON.parse(disk);
  return clientState.queries.flatMap(({ queryKey }) => readBandListName(queryKey) ?? []).toSorted();
}

async function settle(isWaitingForReads: boolean): Promise<void> {
  let shown = '';
  for (let turn = 0, quietTurns = 0; turn < SETTLE_TURNS && quietTurns < QUIET_TURNS; turn += 1) {
    await passTime(2);
    const before = shown;
    shown = listShownTexts().join('\n');
    const isRead = !isWaitingForReads || queryClient.isFetching() === 0;
    const isQuiet = readBandStatus() === 'started' && isRead && shown === before;
    quietTurns = isQuiet ? quietTurns + 1 : 0;
  }
}

function openBand(): void {
  startSessionBand(queryClient);
}

function openApp(address: string): void {
  history.replaceState(null, '', address);
  render(
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={queryCachePersistOptions}
      onSuccess={openBand}
    >
      <App />
    </PersistQueryClientProvider>,
  );
}

async function openOffline(address: string): Promise<void> {
  openApp(address);
  await settle(false);
}

async function openOnlineKeepingNothing(address: string): Promise<void> {
  history.replaceState(null, '', address);
  openBand();
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  await settle(true);
}

function closeApp(): void {
  cleanup();
  stopBand();
  queryClient.clear();
}

async function readEveryView(isOnline: boolean): Promise<ShownByView> {
  const shown = new Map([['the page as it opens', listShownTexts()]]);
  for (const name of screen.queryAllByRole('tab').map((tab) => tab.textContent)) {
    const tab = screen.queryAllByRole('tab').find(({ textContent }) => textContent === name);
    if (tab === undefined) continue;
    fireEvent.click(tab);
    await settle(isOnline);
    shown.set(name, listShownTexts());
  }
  return shown;
}

function listMissing(online: ShownByView, offline: ShownByView): readonly string[] {
  return [...online].flatMap(([view, texts]) =>
    texts
      .filter((text) => !LEAVES_WITH_THE_NETWORK.has(text) && !offline.get(view)?.includes(text))
      .map((text) => `${view}: ${text}`),
  );
}

function listReadsWithNothingToShow(): readonly string[] {
  return queryClient
    .getQueryCache()
    .findAll({ type: 'active' })
    .flatMap((query) => (query.state.data === undefined ? [query.queryHash] : []));
}

async function readOnlineKeepingNothing(address: string): Promise<ShownByView> {
  connect();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  await openOnlineKeepingNothing(address);
  const online = await readEveryView(true);
  closeApp();
  return online;
}

function hasFailedRead(): boolean {
  const queries = queryClient.getQueryCache().getAll();
  return queries.some(({ state }) => state.status === 'error');
}

async function signIn(): Promise<void> {
  openApp('/login');
  await passTimeUntil(() => screen.getByLabelText(i18next.t('auth.usernameLabel')));
  const username = screen.getByLabelText(i18next.t('auth.usernameLabel'));
  fireEvent.change(username, { target: { value: 'ada' } });
  fireEvent.change(screen.getByLabelText(i18next.t('auth.passwordLabel')), {
    target: { value: 'a long enough password' },
  });
  const enter = screen.getByRole('button', { name: i18next.t('auth.submit') });
  await passTimeUntil(() => expect(enter).toHaveProperty('disabled', false));
  fireEvent.click(enter);
  await passTimeUntil(() => expect(location.pathname).toBe('/app'));
}

function listKeptRows(copy: PersistedClient, name: 'sessions' | 'setlists'): object[] {
  const listHash = hashKey(bandListKey(name));
  const kept = copy.clientState.queries.find(({ queryHash }) => queryHash === listHash);
  const rows: object[] = Object(kept?.state.data).rows;
  return rows;
}

function addLaterConcert(disk: string): string {
  const copy: PersistedClient = JSON.parse(disk);
  const rows = listKeptRows(copy, 'sessions');
  const concert: unknown = [rows].flat().find((row) => Object(row).id === CONCERT);
  rows.push({ ...Object(concert), id: 'later-concert', date: new Date(Date.now() + 30 * DAY_MS) });
  return JSON.stringify(copy);
}

function readKeptBeforeFills(name: BandCollectionName, path: string, field: string): object {
  const added = Object.keys(fillFieldsAddedSince(name, {}));
  const rows: unknown = Reflect.get(readBody(path) ?? {}, field);
  const kept = [rows].flat().map((row) => {
    const fields = Object.entries(Object(row)).filter(([key]) => !added.includes(key));
    return Object.fromEntries(fields);
  });
  return { [field]: kept };
}

function buildCopyOfEarlierVersion(): string {
  const ofTheSetlist = (path: string, name: string): object => {
    const rows: unknown = Reflect.get(readBody(path) ?? {}, name);
    const own = [rows].flat().filter((row) => Object(row).setlistId === CONCERT_SETLIST);
    return { [name]: own };
  };
  const setlists = readKeptBeforeFills('setlists', '/api/setlists', 'setlists');
  const listed: unknown = Reflect.get(setlists, 'setlists');
  const setlist: unknown = [listed].flat().find((row) => Object(row).id === CONCERT_SETLIST);
  const client = createIsolatedQueryClient();
  const reads = [
    { queryKey: ['auth', 'session'], data: { authenticated: true } },
    { queryKey: ['songs', 'list'], data: readKeptBeforeFills('songs', '/api/songs', 'songs') },
    { queryKey: ['members', 'list'], data: readBody('/api/members') },
    { queryKey: ['instruments', 'list'], data: readBody('/api/instruments') },
    { queryKey: ['transition-comments', 'list'], data: readBody('/api/transition-comments') },
    { queryKey: ['me', 'profile'], data: readBody('/api/me') },
    { queryKey: ['spotify', 'connection'], data: readBody('/api/spotify/connection') },
    { queryKey: ['sessions', 'list'], data: readBody('/api/sessions') },
    { queryKey: ['setlists', 'list'], data: setlists },
    { queryKey: ['setlists', 'detail', CONCERT_SETLIST], data: { setlist } },
    {
      queryKey: ['setlists', 'entries', CONCERT_SETLIST],
      data: ofTheSetlist('/api/setlists/entries', 'entries'),
    },
    {
      queryKey: ['setlists', 'breaks', CONCERT_SETLIST],
      data: ofTheSetlist('/api/setlists/breaks', 'breaks'),
    },
  ];
  for (const { queryKey, data } of reads) client.setQueryData(queryKey, data);
  const copy = { buster: 'earlier', timestamp: Date.now(), clientState: dehydrate(client) };
  return JSON.stringify(copy);
}

// @FollowsBlueprint test-component-render
describe('the band on a phone that signed in, then lost the network', () => {
  const started = Date.now();

  beforeAll(async () => {
    startFakeClock();
    vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
    await bandRowsStorage.getItem(PERSISTED_CACHE_KEY);
    vi.unstubAllGlobals();
    stubBrowserMissingFromJsdom();
    connect();
    await signIn();
    await passTimeUntil(async () => {
      phone.diskAfterSignIn = await readDisk();
      const isWholeBandKept =
        listKeptCollections(phone.diskAfterSignIn).length === BAND_COLLECTION_NAMES.length;
      if (!isWholeBandKept) throw new Error('a collection is not on the disk after signing in');
    }, DISK_WAIT);
    closeApp();
  }, 60_000);

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(async () => {
    stubBrowserMissingFromJsdom();
    rememberSessionMarker();
    rememberSessionMember(ADA);
    await writeDisk(phone.diskAfterSignIn);
    cutNetwork();
  });

  afterEach(() => {
    act(() => void window.dispatchEvent(new Event('online')));
    closeApp();
    phone.network?.restore();
    phone.network = null;
    localStorage.clear();
    history.replaceState(null, '', '/');
    vi.setSystemTime(started);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(ADDRESSES)(
    'shows on %s, never opened before, all that it shows with the network',
    async (address) => {
      const online = await readOnlineKeepingNothing(address);
      cutNetwork();
      await writeDisk(phone.diskAfterSignIn);
      await openOffline(address);
      const offline = await readEveryView(false);

      expect(listMissing(online, offline)).toEqual([]);
      expect(listReadsWithNothingToShow()).toEqual([]);
      expect(listShownTexts()).not.toContain(READ_FAILED);
    },
  );

  it.each(PAGES_OF_A_ROW)(
    'says on %s that a row made since the last sync could not be loaded, and never that it is gone',
    async (address) => {
      await openOffline(address.replaceAll(/:\w+/gu, 'made-since'));
      const texts = listShownTexts();

      expect(texts).toContain(READ_FAILED);
      expect(texts.filter((text) => SAID_WHEN_GONE.has(text))).toEqual([]);
    },
  );

  it('says the same when the network left after the app was opened', async () => {
    connect();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    await openOffline('/setlists');
    await passTimeUntil(() => expect(queryClient.isFetching()).toBe(0));
    cutNetwork();
    act(() => void window.dispatchEvent(new Event('offline')));
    act(() => {
      history.pushState(null, '', '/setlists/made-since');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await settle(false);
    expect(listShownTexts()).toContain(READ_FAILED);
    expect(listShownTexts()).not.toContain(SETLIST_GONE);
  });

  it('does not say that it is gone after a cut no read met, then reads the lists again by itself', async () => {
    connect();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    await openOffline('/setlists');
    await passTimeUntil(() => expect(queryClient.isFetching()).toBe(0));
    cutNetwork();
    act(() => void window.dispatchEvent(new Event('offline')));
    act(() => {
      history.pushState(null, '', '/setlists/made-since');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    const held: (() => void)[] = [];
    const answers = new Promise<void>((resolve) => held.push(resolve));
    phone.network?.restore();
    phone.network = stubFetch(async (request) => {
      await answers;
      return await answerFromServer(request);
    });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    await settle(false);
    expect(hasFailedRead()).toBe(false);
    expect(listShownTexts()).not.toContain(SETLIST_GONE);

    for (const answer of held) answer();
    await passTimeUntil(() => expect(listShownTexts()).toContain(SETLIST_GONE));
  });

  it('does not say that it is gone while the lists are read again, once the network is back', async () => {
    await openOffline('/setlists/made-since');
    await passTimeUntil(() => expect(hasFailedRead()).toBe(true), DISK_WAIT);
    phone.network?.restore();
    phone.network = stubFetch(() => new Promise<never>(() => undefined));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    await settle(false);

    expect(listShownTexts()).toContain(READ_FAILED);
    expect(listShownTexts()).not.toContain(SETLIST_GONE);
  });

  it('says that a setlist is gone once the phone saw it leave', async () => {
    await openOffline(SETLIST_ADDRESS);
    act(() => void readBand().collections.setlists.utils.writeDelete(CONCERT_SETLIST));
    await settle(false);

    expect(listShownTexts()).toContain(SETLIST_GONE);
    expect(listShownTexts()).not.toContain(READ_FAILED);
    await passTimeUntil(async () => {
      const rows = listKeptRows(JSON.parse(await readDisk()), 'setlists');
      expect(JSON.stringify(rows)).not.toContain(CONCERT_SETLIST);
    }, DISK_WAIT);
  });

  it('says that a setlist deleted with no network is gone, even after the app was opened again', async () => {
    vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
    await openOffline('/setlists');
    await act(async () => {
      await changeBand('deleteSetlist', () => {
        readBand().collections.setlists.delete(CONCERT_SETLIST);
      }).kept;
    });
    closeApp();
    await openOffline(SETLIST_ADDRESS);

    expect(listShownTexts()).toContain(SETLIST_GONE);
    expect(listShownTexts()).not.toContain(READ_FAILED);
  });

  it('opens the search for a free slot, which says that it needs the network', async () => {
    await openOffline('/sessions/slots');

    expect(screen.getByRole('heading', { name: i18next.t('freeSlots.pageTitle') })).toBeTruthy();
    expect(listShownTexts()).toContain(i18next.t('common.needsNetwork'));
    expect(listReadsWithNothingToShow()).toEqual([]);
  });

  it('shows the stage after a new version of the app came out that day', async () => {
    await writeDisk(phone.diskAfterSignIn.replace('"buster":"test"', '"buster":"yesterday"'));
    await openOffline(STAGE_ADDRESS);

    expect(screen.getByRole('heading', { name: 'Naima' })).toBeTruthy();
    expect(document.body.textContent).toContain('Words of Coltrane');
    expect(document.body.textContent).toContain('Swap');
    expect(listShownTexts()).toContain('Ada: Bass');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Dreams' })).toBeTruthy();
  });

  it('shows the setlist at the first opening of the version that moves the copy to another place', async () => {
    await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
    localStorage.setItem(PERSISTED_CACHE_KEY, buildCopyOfEarlierVersion());
    await openOffline(SETLIST_ADDRESS);
    expect(localStorage.getItem(PERSISTED_CACHE_KEY)).toBeNull();
    expect(queryClient.getQueryData(bandListKey('setlistEntries'))).toMatchObject({
      onlyOf: [CONCERT_SETLIST],
    });
    expect(document.body.textContent).toContain('Dreams');
    closeApp();
    await openOffline(SETLIST_ADDRESS);
    expect(document.body.textContent).toContain('Dreams');
  });

  it('shows the songs an earlier version kept before a song had source tracks', async () => {
    await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
    localStorage.setItem(PERSISTED_CACHE_KEY, buildCopyOfEarlierVersion());
    await openOffline('/catalog');
    expect(listShownTexts()).toContain('Dreams');
    expect(readBand().collections.songs.toArray.map(({ sourceTracks }) => sourceTracks)).toEqual([
      [],
      [],
      [],
    ]);
  });

  it('shows the setlists an earlier version kept before a setlist had a playlist', async () => {
    await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
    localStorage.setItem(PERSISTED_CACHE_KEY, buildCopyOfEarlierVersion());
    await openOffline(SETLIST_ADDRESS);
    expect(document.body.textContent).toContain('Dreams');
    const kept = readBand().collections.setlists.toArray;
    expect(kept.map(({ spotifyPlaylist }) => spotifyPlaylist)).toEqual([null, null]);
  });

  it.each([
    ['says nothing of a setlist the earlier copy holds', CONCERT_SETLIST, false],
    ['says that a setlist the earlier copy lacks could not be loaded', PRACTICE_SETLIST, true],
  ])('%s', async (_what, setlistId, isToldUnread) => {
    await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
    localStorage.setItem(PERSISTED_CACHE_KEY, buildCopyOfEarlierVersion());
    await openOffline(`/setlists/${setlistId}`);
    await passTimeUntil(() => expect(hasFailedRead()).toBe(true), DISK_WAIT);
    await settle(false);

    const readFailed = i18next.t('common.readFailed');
    expect(listShownTexts().includes(readFailed)).toBe(isToldUnread);
    expect(listShownTexts().includes('Dreams')).toBe(!isToldUnread);
  });

  it('still shows the setlist when the app is opened again, after reads the network cut', async () => {
    await openOffline(SETLIST_ADDRESS);
    await passTimeUntil(() => expect(hasFailedRead()).toBe(true), DISK_WAIT);
    await settle(false);
    expect(listShownTexts()).not.toContain(i18next.t('common.readFailed'));
    closeApp();
    await openOffline(SETLIST_ADDRESS);

    expect(document.body.textContent).toContain('Dreams');
    expect(document.body.textContent).toContain('Swap');
  });

  it.each([
    ['the network was cut', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server answered 503', () => Promise.resolve(jsonResponse({}, 503))],
  ])(
    'fills an open screen by itself after the very first reads failed, when %s',
    async (_why, fail) => {
      await bandRowsStorage.removeItem(PERSISTED_CACHE_KEY);
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      phone.network?.restore();
      phone.network = stubFetch(fail);
      openApp('/setlists');
      await passTimeUntil(() => expect(hasFailedRead()).toBe(true), DISK_WAIT);
      const said = new Set<string>();
      const watching = new MutationObserver(() =>
        listShownTexts().forEach((text) => said.add(text)),
      );
      watching.observe(document.body, { childList: true, subtree: true, characterData: true });
      connect();

      const setlist = `a[href="${SETLIST_ADDRESS}"]`;
      await passTimeUntil(() => expect(document.querySelector(setlist)).not.toBeNull(), DISK_WAIT);
      watching.disconnect();
      expect([...said]).not.toContain(i18next.t('setlist.indexEmpty'));
    },
    10_000,
  );

  it('opens the note of a transition, ready to be changed', async () => {
    await openOffline(SETLIST_ADDRESS);
    fireEvent.click(screen.getByRole('button', { name: i18next.t('setlist.editTransitionNote') }));

    expect(screen.getByRole('textbox')).toHaveProperty('value', 'Swap');
    expect(listReadsWithNothingToShow()).toEqual([]);
  });

  it('forgets the addresses of the friends once the concert is past, and nothing else', async () => {
    await writeDisk(addLaterConcert(phone.diskAfterSignIn));
    expect(await readDisk()).toContain(FRIEND_ADDRESS);
    const later = Date.now() + DAYS_UNTIL_THE_CONCERT_IS_PAST * DAY_MS;
    vi.setSystemTime(later);
    await openOffline(SETLIST_ADDRESS);

    expect(document.body.textContent).toContain('Dreams');
    await passTimeUntil(
      async () => expect(await readDisk()).not.toContain(FRIEND_ADDRESS),
      DISK_WAIT,
    );
    expect(listKeptCollections(await readDisk())).toEqual(
      BAND_COLLECTION_NAMES.filter((name) => name !== 'registrations').toSorted(),
    );
  });

  it('reads everything again when the app opens with the network on a copy saved a moment ago', async () => {
    const network = connect();
    openApp('/band');

    await passTimeUntil(() => {
      const paths = new Set(network.calls.map(({ url }) => new URL(url).pathname));
      const expected = [...Object.keys(EMPTY_BAND_ANSWERS), REGISTRATIONS_PATH];
      expect(expected.filter((path) => !paths.has(path))).toEqual([]);
    });
  });
});
