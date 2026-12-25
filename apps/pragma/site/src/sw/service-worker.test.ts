import { describe, expect, it, vi } from 'vitest';
import {
  buildResponse,
  buildWindowClient,
  loadServiceWorker,
  type FakeRequest,
  type FakeResponse,
} from './service-worker.test-utils';

const SHELL_CACHE = 'pragma-v4-shell';
const ORIGIN = 'https://pragma.borso.fr';
const ASSET_URL = `${ORIGIN}/assets/index-Xz6wOtFh.js`;
const CATALOG_URL = `${ORIGIN}/api/songs`;
const SETLIST_ENTRIES_PATH = '/api/setlists/setlist-1/entries';

function serveAlways(
  response: FakeResponse,
): (request: FakeRequest | string) => Promise<FakeResponse> {
  return () => Promise.resolve(response);
}

describe('sw.js, the worker that ships', () => {
  it('registers the listeners for caching and for push', () => {
    const worker = loadServiceWorker(serveAlways(buildResponse('', 'text/plain')));
    expect([...worker.listeners.keys()].toSorted()).toEqual([
      'activate',
      'fetch',
      'install',
      'notificationclick',
      'push',
    ]);
  });

  it('caches the bundles the entry point names on install, so the first visit already works offline', async () => {
    const entryPoint = buildResponse(
      '<script type="module" crossorigin src="/assets/index-Xz6wOtFh.js"></script>' +
        '<link rel="stylesheet" crossorigin href="/assets/index-Ab12Cd34.css">' +
        '<link rel="modulepreload" href="/assets/index-Xz6wOtFh.js">' +
        '<link rel="manifest" href="/manifest.webmanifest" />',
      'text/html',
    );
    const worker = loadServiceWorker((request) =>
      Promise.resolve(
        request === '/index.html' || request === '/'
          ? entryPoint
          : buildResponse('export {}', 'text/javascript'),
      ),
    );

    await worker.dispatch('install', {});

    expect([...(worker.caches.namedCaches.get(SHELL_CACHE)?.entries.keys() ?? [])]).toEqual([
      '/assets/index-Xz6wOtFh.js',
      '/assets/index-Ab12Cd34.css',
      '/index.html',
      '/',
      '/manifest.webmanifest',
    ]);
  });

  it('deletes a cache from an earlier version on activate, which is what unbricks a poisoned client', async () => {
    const worker = loadServiceWorker(serveAlways(buildResponse('', 'text/plain')));
    worker.caches.seed(
      'pragma-v3-shell',
      '/assets/old.js',
      buildResponse('<!doctype html>', 'text/html'),
    );
    worker.caches.seed(
      SHELL_CACHE,
      '/assets/kept.js',
      buildResponse('export {}', 'text/javascript'),
    );

    const activate = worker.listeners.get('activate');
    let finished: Promise<unknown> = Promise.resolve();
    activate?.({ waitUntil: (work: Promise<unknown>) => (finished = work) });
    await finished;

    expect([...worker.caches.namedCaches.keys()]).toEqual([SHELL_CACHE]);
  });

  it('never stores an asset URL the origin answered with HTML', async () => {
    const fallbackHtml = buildResponse('<!doctype html>', 'text/html; charset=utf-8');
    const worker = loadServiceWorker(serveAlways(fallbackHtml));

    const served = await worker.respondTo({ url: ASSET_URL });

    expect(served?.body).toBe('<!doctype html>');
    expect(await worker.caches.match(ASSET_URL)).toBeUndefined();
  });

  it('refuses to serve an HTML entry a previous version poisoned, and refetches instead', async () => {
    const realBundle = buildResponse('console.log(1)', 'text/javascript');
    const fetchStub = vi.fn(serveAlways(realBundle));
    const worker = loadServiceWorker(fetchStub);
    worker.caches.seed(
      SHELL_CACHE,
      '/assets/index-Xz6wOtFh.js',
      buildResponse('<!doctype html>', 'text/html'),
    );

    const served = await worker.respondTo({ url: ASSET_URL });

    expect(served?.body).toBe('console.log(1)');
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('serves a cached asset without a request, because its name changes when its bytes do', async () => {
    const fetchStub = vi.fn(serveAlways(buildResponse('fresh', 'text/javascript')));
    const worker = loadServiceWorker(fetchStub);
    worker.caches.seed(
      SHELL_CACHE,
      '/assets/index-Xz6wOtFh.js',
      buildResponse('cached', 'text/javascript'),
    );

    const served = await worker.respondTo({ url: ASSET_URL });

    expect(served?.body).toBe('cached');
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('refreshes the entry point on every navigation, so the offline fallback is never the install-time copy', async () => {
    const page = buildResponse('<!doctype html><title>fresh</title>', 'text/html');
    const worker = loadServiceWorker(serveAlways(page));

    await worker.respondTo({ url: 'https://pragma.borso.fr/catalog', mode: 'navigate' });

    await vi.waitFor(async () => {
      const entryPoint = await worker.caches.match('/index.html');
      expect(entryPoint?.body).toBe('<!doctype html><title>fresh</title>');
    });
  });

  it('sends an API read to the network even when a cache holds an older copy, so a saved setlist order is never answered from before the drags', async () => {
    const savedOrder = buildResponse('{"entries":[{"id":"b"},{"id":"a"}]}', 'application/json');
    const fetchStub = vi.fn(serveAlways(savedOrder));
    const worker = loadServiceWorker(fetchStub);
    const olderOrder = buildResponse('{"entries":[{"id":"a"},{"id":"b"}]}', 'application/json');
    worker.caches.seed('pragma-v4-data', SETLIST_ENTRIES_PATH, olderOrder);
    worker.caches.seed(SHELL_CACHE, SETLIST_ENTRIES_PATH, olderOrder);

    const served = await worker.respondTo({ url: `${ORIGIN}${SETLIST_ENTRIES_PATH}` });
    const receivedByThePage = served ?? (await fetchStub(SETLIST_ENTRIES_PATH));

    expect(receivedByThePage.body).toBe(savedOrder.body);
  });

  it('deletes the API data cache of the previous version on activate', async () => {
    const worker = loadServiceWorker(serveAlways(buildResponse('', 'text/plain')));
    worker.caches.seed(
      'pragma-v4-data',
      SETLIST_ENTRIES_PATH,
      buildResponse('{"entries":[]}', 'application/json'),
    );

    await worker.dispatch('activate', {});

    expect([...worker.caches.namedCaches.keys()]).toEqual([]);
  });

  it('leaves a mutation to the network', async () => {
    const worker = loadServiceWorker(serveAlways(buildResponse('[]', 'application/json')));

    const write = await worker.respondTo({ url: CATALOG_URL, method: 'POST' });

    expect(write).toBeUndefined();
  });

  it('leaves a path it does not know to the network', async () => {
    const worker = loadServiceWorker(serveAlways(buildResponse('', 'application/json')));

    const served = await worker.respondTo({ url: 'https://pragma.borso.fr/api/auth/login' });

    expect(served).toBeUndefined();
  });
});

function pushData(payload: unknown) {
  return { json: () => payload };
}

function failAlways(): Promise<FakeResponse> {
  return Promise.reject(new Error('offline'));
}

const TAKE_PUSH = {
  messageKey: 'take-created',
  parameters: { actorName: 'Hugo', songTitle: 'Seven Nation Army' },
  url: '/catalog/song-1?take=take-1',
  tag: 'take:take-1',
};

const PAGE_URL = `${ORIGIN}/setlists/setlist-1/scene`;
const OLD_ENTRY = buildResponse('<script src="/assets/old.js"></script>', 'text/html');
const NEW_ENTRY = buildResponse('<script src="/assets/new.js"></script>', 'text/html');
const BUNDLE = buildResponse('export {}', 'text/javascript');

function openAfterAnUpdate(answerAsset: () => Promise<FakeResponse>, page = NEW_ENTRY) {
  const worker = loadServiceWorker((request) =>
    typeof request === 'string' ? answerAsset() : Promise.resolve(page),
  );
  worker.caches.seed(SHELL_CACHE, '/index.html', OLD_ENTRY);
  worker.caches.seed(SHELL_CACHE, '/assets/old.js', BUNDLE);
  return worker;
}

describe('sw.js, opening the app in a concert hall', () => {
  it('opens the new version once it is whole on the phone', async () => {
    const worker = openAfterAnUpdate(() => Promise.resolve(BUNDLE));

    expect(await worker.respondTo({ url: PAGE_URL, mode: 'navigate' })).toBe(NEW_ENTRY);

    expect(await worker.caches.match('/index.html')).toBe(NEW_ENTRY);
    expect(await worker.caches.match('/assets/new.js')).toBe(BUNDLE);
  });

  it.each([
    ['is cut', () => Promise.reject(new TypeError('network'))],
    ['fails', () => Promise.resolve(buildResponse('', 'text/javascript', 500))],
    ['is answered by a page', () => Promise.resolve(OLD_ENTRY)],
  ])('opens and keeps the version it has when the bundle of the new one %s', async (_c, answer) => {
    const worker = openAfterAnUpdate(answer);

    expect(await worker.respondTo({ url: PAGE_URL, mode: 'navigate' })).toBe(OLD_ENTRY);

    expect(await worker.caches.match('/index.html')).toBe(OLD_ENTRY);
  });

  it('opens the version it has after three seconds without an answer', async () => {
    vi.useFakeTimers();
    const worker = loadServiceWorker(() => new Promise(() => undefined));
    worker.caches.seed(SHELL_CACHE, '/index.html', OLD_ENTRY);
    let opened: FakeResponse | undefined;
    void worker.respondTo({ url: PAGE_URL, mode: 'navigate' }).then((page) => (opened = page));

    await vi.advanceTimersByTimeAsync(2_999);
    expect(opened).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    vi.useRealTimers();

    expect(opened).toBe(OLD_ENTRY);
  });

  it('waits for the network when the phone holds no version yet', async () => {
    const worker = loadServiceWorker((request) =>
      typeof request === 'string'
        ? Promise.reject(new TypeError('network'))
        : Promise.resolve(NEW_ENTRY),
    );

    expect(await worker.respondTo({ url: PAGE_URL, mode: 'navigate' })).toBe(NEW_ENTRY);
  });

  it('stays alive after the three seconds, and keeps the version that arrived late', async () => {
    vi.useFakeTimers();
    const worker = loadServiceWorker(
      (request) =>
        new Promise((resolve) => {
          setTimeout(() => resolve(typeof request === 'string' ? BUNDLE : NEW_ENTRY), 4_000);
        }),
    );
    worker.caches.seed(SHELL_CACHE, '/index.html', OLD_ENTRY);
    const opening = worker.respondTo({ url: PAGE_URL, mode: 'navigate' });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await opening).toBe(OLD_ENTRY);

    let isWorkDone = false;
    const finishing = worker.finishWork().then(() => {
      isWorkDone = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(isWorkDone).toBe(false);
    await vi.advanceTimersByTimeAsync(5_000);
    await finishing;
    vi.useRealTimers();

    expect(await worker.caches.match('/index.html')).toBe(NEW_ENTRY);
    expect(await worker.caches.match('/assets/new.js')).toBe(BUNDLE);
  });

  it('opens the version it has when the site answers 500', async () => {
    const outage = buildResponse('<!doctype html>', 'text/html', 500);
    const worker = openAfterAnUpdate(() => Promise.resolve(BUNDLE), outage);

    expect(await worker.respondTo({ url: PAGE_URL, mode: 'navigate' })).toBe(OLD_ENTRY);
  });

  it('hands over a refusal without keeping it', async () => {
    const refusal = buildResponse('<!doctype html>', 'text/html', 499);
    const worker = openAfterAnUpdate(() => Promise.resolve(BUNDLE), refusal);

    expect(await worker.respondTo({ url: PAGE_URL, mode: 'navigate' })).toBe(refusal);

    expect(await worker.caches.match('/index.html')).toBe(OLD_ENTRY);
  });

  it.each(['/api/calendar.ics', '/oauth/authorize?client_id=a', '/mcp'])(
    'leaves %s to the server, which is no page of the app',
    async (path) => {
      const worker = openAfterAnUpdate(() => Promise.resolve(BUNDLE));
      expect(await worker.respondTo({ url: `${ORIGIN}${path}`, mode: 'navigate' })).toBeUndefined();
    },
  );
});

describe('sw.js, push notifications', () => {
  it('renders a take notification in English with its link and its group tag', async () => {
    const worker = loadServiceWorker(failAlways, { language: 'en-GB' });
    await worker.dispatch('push', { data: pushData(TAKE_PUSH) });
    expect(worker.notifications).toEqual([
      {
        title: 'New take',
        options: {
          body: 'Hugo posted a take of Seven Nation Army',
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: 'take:take-1',
          renotify: true,
          data: { url: '/catalog/song-1?take=take-1' },
        },
      },
    ]);
  });

  it('renders the same push in French on a French device', async () => {
    const worker = loadServiceWorker(failAlways, { language: 'FR-fr' });
    await worker.dispatch('push', { data: pushData(TAKE_PUSH) });
    expect(worker.notifications[0]?.title).toBe('Nouvelle prise');
    expect(worker.notifications[0]?.options.body).toBe(
      'Hugo a publié une prise de Seven Nation Army',
    );
  });

  it('renders every message key the API sends, in both languages', async () => {
    const pushes = [
      ['take-comment-created', { songTitle: 'Song' }],
      ['song-created', { songTitle: 'Song' }],
      ['session-created', { sessionDate: 'not a date' }],
      ['session-changed', { sessionDate: 'not a date' }],
      ['setlist-changed', { setlistName: 'Summer' }],
      ['song-lineup-changed', { songTitle: 'Song' }],
      ['transition-changed', { songATitle: 'One', songBTitle: 'Two' }],
      ['streak-at-risk', { days: '12', jokersAfter: '2' }],
      ['streak-at-risk-last', { days: '12' }],
      ['streak-band-count', { count: '3' }],
      ['streak-band-count-one', { count: '1' }],
    ] as const;
    const english = loadServiceWorker(failAlways, { language: 'en' });
    const french = loadServiceWorker(failAlways, { language: 'fr' });
    for (const [messageKey, parameters] of pushes) {
      const pushMessage = { messageKey, parameters: { actorName: 'Ana', ...parameters } };
      await english.dispatch('push', { data: pushData(pushMessage) });
      await french.dispatch('push', { data: pushData(pushMessage) });
    }
    expect(english.notifications.map((shown) => shown.title)).toEqual([
      'New comment',
      'New song',
      'New session',
      'Session changed',
      'Setlist changed',
      'Lineup changed',
      'Transition changed',
      'Your 12-day flame is waiting',
      'Your 12-day flame goes out at midnight',
      'Practice time',
      'Practice time',
    ]);
    expect(french.notifications.map((shown) => shown.title)).toEqual([
      'Nouveau commentaire',
      'Nouveau morceau',
      'Nouvelle session',
      'Session modifiée',
      'Setlist modifiée',
      'Composition modifiée',
      'Transition modifiée',
      'Ta flamme de 12 jours attend',
      'Ta flamme de 12 jours s’éteint à minuit',
      'À toi de jouer',
      'À toi de jouer',
    ]);
    expect(english.notifications.map((shown) => shown.options.body)).toEqual([
      'Ana commented on a take of Song',
      'Ana added Song to the catalogue',
      'Ana planned a session on not a date',
      'Ana changed the session on not a date',
      'Ana changed the setlist Summer',
      'Ana changed the lineup of Song',
      'Ana changed the transition One → Two',
      'Come by before midnight, or a joker goes. You will have 2 left.',
      'No joker left this week. Open Pragma before midnight.',
      '3 members already lit their flame today. Your turn?',
      '1 member already lit their flame today. Your turn?',
    ]);
    expect(french.notifications.map((shown) => shown.options.body)).toEqual([
      'Ana a commenté une prise de Song',
      'Ana a ajouté Song au catalogue',
      'Ana a prévu une session le not a date',
      'Ana a modifié la session du not a date',
      'Ana a modifié la setlist Summer',
      'Ana a modifié la composition de Song',
      'Ana a modifié la transition One → Two',
      'Passe avant minuit. Sinon un joker part, il t’en restera 2.',
      'Tu n’as plus de joker cette semaine. Ouvre Pragma avant minuit.',
      '3 membres ont déjà allumé leur flamme aujourd’hui. À toi ?',
      '1 membre a déjà allumé sa flamme aujourd’hui. À toi ?',
    ]);
  });

  it('writes a session date in the band time zone and the device language', async () => {
    const worker = loadServiceWorker(failAlways, { language: 'en-GB' });
    const sessionDate = '2026-10-24T18:30:00.000Z';
    await worker.dispatch('push', {
      data: pushData({
        messageKey: 'session-created',
        parameters: { actorName: 'Ana', sessionDate },
      }),
    });
    const expectedDate = new Date(sessionDate).toLocaleString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Paris',
    });
    expect(worker.notifications[0]?.options.body).toBe(`Ana planned a session on ${expectedDate}`);
    expect(expectedDate).toContain('20:30');
  });

  it('names a former member as someone and keeps a placeholder it has no value for', async () => {
    const worker = loadServiceWorker(failAlways, { language: 'en' });
    await worker.dispatch('push', {
      data: pushData({ messageKey: 'take-created', parameters: { actorName: '', songTitle: 7 } }),
    });
    await worker.dispatch('push', {
      data: pushData({ messageKey: 'take-created', parameters: null }),
    });
    expect(worker.notifications.map((shown) => shown.options.body)).toEqual([
      'Someone posted a take of {songTitle}',
      'Someone posted a take of {songTitle}',
    ]);
  });

  it('falls back to a generic line, in English, for a push it cannot read', async () => {
    const worker = loadServiceWorker(failAlways);
    await worker.dispatch('push', { data: null });
    await worker.dispatch('push', { data: pushData(null) });
    await worker.dispatch('push', { data: pushData({ messageKey: 'templates' }) });
    await worker.dispatch('push', { data: pushData({ messageKey: 'toString' }) });
    await worker.dispatch('push', {
      data: {
        json: () => {
          throw new Error('not json');
        },
      },
    });
    expect(worker.notifications.map((shown) => shown.options.body)).toEqual([
      'Something changed in the band.',
      'Something changed in the band.',
      'Something changed in the band.',
      'Something changed in the band.',
      'Something changed in the band.',
    ]);
    expect(worker.notifications[0]?.title).toBe('Band update');
    expect(worker.notifications[0]?.options).toEqual({
      body: 'Something changed in the band.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: '/app' },
    });
  });

  it('focuses an open window and sends it to the notification URL', async () => {
    const client = buildWindowClient();
    const worker = loadServiceWorker(failAlways, { windowClients: [client] });
    const close = vi.fn();
    await worker.dispatch('notificationclick', {
      notification: { close, data: { url: '/sessions/session-1' } },
    });
    expect(close).toHaveBeenCalledOnce();
    expect(client.focusCount).toBe(1);
    expect(client.visited).toEqual(['/sessions/session-1']);
    expect(worker.openedWindows).toEqual([]);
  });

  it('survives a window that refuses to navigate', async () => {
    const refusing = {
      focus: () => Promise.resolve(refusing),
      navigate: () => Promise.reject(new Error('uncontrolled')),
    };
    const worker = loadServiceWorker(failAlways, { windowClients: [refusing] });
    await expect(
      worker.dispatch('notificationclick', {
        notification: { close: vi.fn(), data: { url: '/setlists/setlist-1' } },
      }),
    ).resolves.toBe(refusing);
  });

  it('keeps a focused window that cannot navigate', async () => {
    const bare = { focus: () => Promise.resolve(bare) };
    const worker = loadServiceWorker(failAlways, { windowClients: [bare] });
    await expect(
      worker.dispatch('notificationclick', { notification: { close: vi.fn(), data: {} } }),
    ).resolves.toBe(bare);
  });

  it('opens a new window when none is open, at home when the URL is missing', async () => {
    const worker = loadServiceWorker(failAlways, { windowClients: [{}] });
    await worker.dispatch('notificationclick', { notification: { close: vi.fn() } });
    await worker.dispatch('notificationclick', {
      notification: { close: vi.fn(), data: { url: '/catalog/song-1' } },
    });
    expect(worker.openedWindows).toEqual(['/app', '/catalog/song-1']);
  });
});
