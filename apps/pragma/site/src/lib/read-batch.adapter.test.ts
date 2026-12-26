import { afterEach, describe, expect, it, vi } from 'vitest';
import { LONGEST_ANSWER_WAIT_MS } from './band/deadline.utils';
import { createReadTransport, type ReadBatchFailure } from './read-batch.adapter';

type FetchResponse = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface SentRequest {
  readonly input: RequestInfo | URL;
  readonly init: RequestInit | undefined;
  readonly answer: (response: Response) => void;
  readonly fail: (reason: unknown) => void;
}

const API_BASE = 'https://api.pragma.test';
const RETRY_DELAY_MS = 1000;
const READ_INIT: RequestInit = { method: 'GET', credentials: 'include' };

function harness() {
  const sent: SentRequest[] = [];
  const closers: (() => void)[] = [];
  const retryWaits: (() => void)[] = [];
  const failures: ReadBatchFailure[] = [];
  const fetchResponse = vi.fn<FetchResponse>(
    (input, init) =>
      new Promise<Response>((answer, fail) => {
        sent.push({ input, init, answer, fail });
      }),
  );
  const transport = createReadTransport({
    apiBase: API_BASE,
    closeGroup: (close) => closers.push(close),
    waitBeforeRetry: (retry) => retryWaits.push(retry),
    fetchResponse,
    reportBatchFailure: (failure) => failures.push(failure),
  });
  return {
    retryWaits,
    transport,
    sent,
    failures,
    read: (path: string, init: RequestInit = READ_INIT) =>
      transport.send(`${API_BASE}${path}`, init),
    closeTick: () => closers.splice(0).forEach((close) => close()),
    waitOutRetryDelay: () => retryWaits.splice(0).forEach((retry) => retry()),
    request: (index: number): SentRequest => {
      const request = sent[index];
      if (request === undefined) throw new Error(`no request ${String(index)} left the tab`);
      return request;
    },
  };
}

function batchBody(request: SentRequest): unknown {
  return typeof request.init?.body === 'string' ? JSON.parse(request.init.body) : null;
}

function batchAnswer(
  ...answers: readonly { status: number; body: string; etag?: string }[]
): Response {
  return new Response(
    JSON.stringify({
      answers: answers.map((answer) => ({ ...answer, contentType: 'application/json' })),
    }),
    { status: 200 },
  );
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) {
    await Promise.resolve();
  }
}

const reads = (count: number) =>
  Array.from({ length: count }, (_, index) => `/api/songs/${String(index)}`);

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-pure-unit
describe('the reads of one tick', () => {
  it('leave as one batch, and each caller gets its own answer', async () => {
    const tab = harness();
    const songs = tab.read('/api/songs');
    const profile = tab.read('/api/me');

    expect(tab.sent).toHaveLength(0);
    tab.closeTick();

    expect(tab.sent).toHaveLength(1);
    expect(tab.request(0).input).toBe(`${API_BASE}/api/read-batch`);
    expect(tab.request(0).init?.method).toBe('POST');
    expect(batchBody(tab.request(0))).toStrictEqual({
      reads: [
        { path: '/api/songs', headers: {} },
        { path: '/api/me', headers: {} },
      ],
    });
    tab
      .request(0)
      .answer(batchAnswer({ status: 200, body: '["song"]' }, { status: 401, body: '{}' }));

    const [songsResponse, profileResponse] = await Promise.all([songs, profile]);
    expect(await songsResponse.json()).toStrictEqual(['song']);
    expect(profileResponse.status).toBe(401);
    expect(tab.failures).toStrictEqual([]);
  });

  it('leave as a plain GET when the tick holds one read', async () => {
    const tab = harness();
    const init = { ...READ_INIT, headers: new Headers({ 'x-ballot-token': 'ballot-1' }) };
    const votes = tab.read('/api/audience/votes', init);
    tab.closeTick();

    expect(tab.request(0).input).toBe(`${API_BASE}/api/audience/votes`);
    expect(tab.request(0).init).toStrictEqual({
      credentials: 'include',
      headers: { 'x-ballot-token': 'ballot-1' },
      signal: expect.any(AbortSignal),
    });
    tab.request(0).answer(new Response('{"votes":[]}', { status: 200 }));

    expect(await (await votes).json()).toStrictEqual({ votes: [] });
  });

  it('close a tick once, however many reads it holds', () => {
    const closers: (() => void)[] = [];
    const transport = createReadTransport({
      apiBase: API_BASE,
      closeGroup: (close) => closers.push(close),
      fetchResponse: () => new Promise<Response>(() => undefined),
      reportBatchFailure: () => undefined,
    });
    void transport.send(`${API_BASE}/api/songs`, READ_INIT);
    void transport.send(`${API_BASE}/api/me`, READ_INIT);

    expect(closers).toHaveLength(1);
  });

  it('send a read that came with no options', () => {
    const tab = harness();
    void tab.transport.send(`${API_BASE}/api/songs`);
    tab.closeTick();

    expect(tab.request(0).input).toBe(`${API_BASE}/api/songs`);
  });

  it('send a read asked twice once, and give each caller a body of its own', async () => {
    const tab = harness();
    const probe = tab.read('/api/instruments');
    const list = tab.read('/api/instruments');
    tab.closeTick();

    expect(tab.sent).toHaveLength(1);
    expect(tab.request(0).input).toBe(`${API_BASE}/api/instruments`);
    expect(tab.request(0).init).toStrictEqual({
      credentials: 'include',
      headers: {},
      signal: expect.any(AbortSignal),
    });
    tab.request(0).answer(
      new Response('{"instruments":[]}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const [probeResponse, listResponse] = await Promise.all([probe, list]);
    expect(await probeResponse.json()).toStrictEqual({ instruments: [] });
    expect(await listResponse.json()).toStrictEqual({ instruments: [] });
    expect(listResponse.headers.get('content-type')).toBe('application/json');
  });

  it('fail both callers of a shared read when the network drops twice', async () => {
    const tab = harness();
    const probe = tab.read('/api/instruments');
    const list = tab.read('/api/instruments');
    tab.closeTick();
    const offline = new TypeError('Failed to fetch');
    tab.request(0).fail(offline);
    await settle();
    tab.waitOutRetryDelay();
    tab.request(1).fail(offline);

    await expect(probe).rejects.toMatchObject({ name: 'NetworkDropError', cause: offline });
    await expect(list).rejects.toMatchObject({ name: 'NetworkDropError', cause: offline });
  });
});

describe('the two requests in flight', () => {
  it('hold a third group until one of the two answers', async () => {
    const tab = harness();
    void tab.read('/api/songs');
    tab.closeTick();
    void tab.read('/api/me');
    tab.closeTick();
    const third = tab.read('/api/tasks');
    tab.closeTick();

    expect(tab.sent).toHaveLength(2);
    tab.request(1).answer(new Response('{}', { status: 200 }));
    await settle();

    expect(tab.sent).toHaveLength(3);
    expect(tab.request(2).input).toBe(`${API_BASE}/api/tasks`);
    tab.request(2).answer(new Response('[]', { status: 200 }));
    expect((await third).status).toBe(200);
  });

  it('free a slot when a lone read fails, while its retry waits', async () => {
    const tab = harness();
    void tab.read('/api/songs');
    tab.closeTick();
    void tab.read('/api/me');
    tab.closeTick();
    void tab.read('/api/tasks');
    tab.closeTick();
    tab.request(0).fail(new TypeError('Failed to fetch'));
    await settle();

    expect(tab.sent).toHaveLength(3);
    expect(tab.retryWaits).toHaveLength(1);
  });

  it('merge the groups that waited into one batch when a slot frees', async () => {
    const tab = harness();
    void tab.read('/api/songs');
    tab.closeTick();
    void tab.read('/api/me');
    tab.closeTick();
    void tab.read('/api/tasks');
    void tab.read('/api/streaks');
    tab.closeTick();
    void tab.read('/api/members');
    tab.closeTick();

    expect(tab.sent).toHaveLength(2);
    tab.request(0).answer(new Response('{}', { status: 200 }));
    await settle();

    expect(tab.sent).toHaveLength(3);
    expect(batchBody(tab.request(2))).toStrictEqual({
      reads: [
        { path: '/api/tasks', headers: {} },
        { path: '/api/streaks', headers: {} },
        { path: '/api/members', headers: {} },
      ],
    });
  });

  it('send 23 reads of one live invalidation as 10, 10, then 3 once a slot frees', async () => {
    const tab = harness();
    const pending = reads(23).map((path) => tab.read(path));
    tab.closeTick();

    expect(tab.sent.map((request) => batchBody(request))).toStrictEqual([
      { reads: reads(10).map((path) => ({ path, headers: {} })) },
      {
        reads: reads(20)
          .slice(10)
          .map((path) => ({ path, headers: {} })),
      },
    ]);
    tab.request(0).answer(batchAnswer(...reads(10).map(() => ({ status: 200, body: '{}' }))));
    await settle();

    expect(tab.sent).toHaveLength(3);
    expect(batchBody(tab.request(2))).toStrictEqual({
      reads: reads(23)
        .slice(20)
        .map((path) => ({ path, headers: {} })),
    });
    expect((await pending[0])?.status).toBe(200);
  });

  it('let a write through at once, beside two reads in flight', () => {
    const tab = harness();
    void tab.read('/api/songs');
    tab.closeTick();
    void tab.read('/api/me');
    tab.closeTick();
    const write = { method: 'POST', body: '{}' };
    void tab.transport.send(`${API_BASE}/api/tasks`, write);

    expect(tab.sent).toHaveLength(3);
    expect(tab.request(2).init).toBe(write);
  });

  it.each([
    ['a URL object', new URL(`${API_BASE}/api/songs`)],
    ['a path outside the API', `${API_BASE}/oauth/token`],
  ])('let %s through at once', (_, input) => {
    const tab = harness();
    void tab.transport.send(input, READ_INIT);

    expect(tab.request(0).input).toBe(input);
  });

  it('let a read with a header the batch cannot carry leave alone at once', () => {
    const tab = harness();
    const init = { headers: { accept: 'text/calendar' } };
    void tab.read('/api/calendar', init);

    expect(tab.request(0).init).toBe(init);
  });

  it('start over empty after a reset, and an answer from before the reset frees nothing', async () => {
    const tab = harness();
    void tab.read('/api/songs');
    tab.closeTick();
    void tab.read('/api/me');
    tab.closeTick();
    void tab.read('/api/lost');
    tab.transport.reset();
    tab.closeTick();
    void tab.read('/api/tasks');
    tab.closeTick();
    void tab.read('/api/streaks');
    tab.closeTick();
    void tab.read('/api/members');
    tab.closeTick();

    expect(tab.sent.map((request) => request.input)).toStrictEqual([
      `${API_BASE}/api/songs`,
      `${API_BASE}/api/me`,
      `${API_BASE}/api/tasks`,
      `${API_BASE}/api/streaks`,
    ]);
    tab.request(0).answer(new Response('{}', { status: 200 }));
    await settle();
    expect(tab.sent).toHaveLength(4);
  });
});

async function failTwice(fail: (request: SentRequest) => void): Promise<{
  tab: ReturnType<typeof harness>;
  songs: Promise<Response>;
  profile: Promise<Response>;
}> {
  const tab = harness();
  const songs = tab.read('/api/songs');
  const profile = tab.read('/api/me');
  tab.closeTick();
  fail(tab.request(0));
  await settle();
  tab.waitOutRetryDelay();
  fail(tab.request(1));
  return { tab, songs, profile };
}

describe('a batch that fails on its retry too', () => {
  it('hands every caller the status of the refused retry, and reports both tries', async () => {
    const { tab, songs, profile } = await failTwice((request) =>
      request.answer(
        new Response('{"message":"Service Unavailable"}', {
          status: 503,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    const responses = await Promise.all([songs, profile]);
    expect(responses.map((response) => response.status)).toStrictEqual([503, 503]);
    expect(await responses[1].json()).toStrictEqual({ message: 'Service Unavailable' });
    expect(tab.failures).toStrictEqual([
      { status: 503, size: 2 },
      { status: 503, size: 2 },
    ]);
  });

  it('rejects every caller when the network drops twice, and reports neither drop', async () => {
    const offline = new TypeError('Failed to fetch');
    const { tab, songs, profile } = await failTwice((request) => request.fail(offline));

    await expect(songs).rejects.toMatchObject({ name: 'NetworkDropError', cause: offline });
    await expect(profile).rejects.toMatchObject({ name: 'NetworkDropError', cause: offline });
    expect(tab.failures).toStrictEqual([]);
  });

  it.each([
    ['an answered batch', 200, []],
    [
      'a refused batch',
      503,
      [
        { status: 503, size: 2 },
        { status: 503, size: 2 },
      ],
    ],
  ])('reports only the status when the network cuts the body of %s', async (_, status, reports) => {
    const { tab, songs, profile } = await failTwice((request) => {
      const cutBody = new ReadableStream({
        start: (controller) => controller.error(new TypeError('network error')),
      });
      request.answer(new Response(cutBody, { status }));
    });

    await expect(songs).rejects.toThrow('network error');
    await expect(profile).rejects.toThrow('network error');
    expect(tab.failures).toStrictEqual(reports);
  });

  it('rejects every caller when the answer is not JSON, and reports it', async () => {
    const { tab, songs, profile } = await failTwice((request) =>
      request.answer(new Response('oops', { status: 200 })),
    );

    await expect(songs).rejects.toMatchObject({
      message: 'read-batch-malformed',
      cause: expect.any(SyntaxError),
    });
    await expect(profile).rejects.toMatchObject({
      message: 'read-batch-malformed',
      cause: expect.any(SyntaxError),
    });
    expect(tab.failures).toStrictEqual([
      { status: null, size: 2 },
      { status: null, size: 2 },
    ]);
  });

  it('rejects every caller when the answer holds one answer too few, and reports it', async () => {
    const { tab, songs, profile } = await failTwice((request) =>
      request.answer(new Response(JSON.stringify({ answers: [] }), { status: 200 })),
    );

    await expect(songs).rejects.toMatchObject({
      message: 'read-batch-malformed',
      cause: { message: 'unpaired answers' },
    });
    await expect(profile).rejects.toThrow('read-batch-malformed');
    expect(tab.failures).toHaveLength(2);
  });
});

describe('a batch refused for a reason a retry cannot change', () => {
  it('hands every caller the refusal at once, reports it, and waits for nothing', async () => {
    const tab = harness();
    const songs = tab.read('/api/songs');
    const profile = tab.read('/api/me');
    tab.closeTick();
    tab.request(0).answer(new Response('{"error":"read-batch-invalid"}', { status: 400 }));

    const responses = await Promise.all([songs, profile]);
    expect(responses.map((response) => response.status)).toStrictEqual([400, 400]);
    expect(tab.failures).toStrictEqual([{ status: 400, size: 2 }]);
    expect(tab.retryWaits).toHaveLength(0);
  });
});

async function failBatchOf(paths: readonly string[], failure: 'refused' | 'dropped') {
  const tab = harness();
  const pending = paths.map((path) => tab.read(path));
  tab.closeTick();
  if (failure === 'refused') {
    tab.request(0).answer(new Response('{}', { status: 503 }));
  } else {
    tab.request(0).fail(new TypeError('Failed to fetch'));
  }
  await settle();
  return { tab, pending };
}

describe('the reads of a failed batch, retried by the transport', () => {
  it.each(['refused', 'dropped'] as const)(
    'leave again as one batch once the delay is over, when the batch was %s',
    async (failure) => {
      const { tab, pending } = await failBatchOf(['/api/songs', '/api/me', '/api/tasks'], failure);

      expect(tab.sent).toHaveLength(1);
      expect(tab.retryWaits).toHaveLength(1);
      tab.waitOutRetryDelay();

      expect(tab.sent).toHaveLength(2);
      expect(batchBody(tab.request(1))).toStrictEqual({
        reads: [
          { path: '/api/songs', headers: {} },
          { path: '/api/me', headers: {} },
          { path: '/api/tasks', headers: {} },
        ],
      });
      tab
        .request(1)
        .answer(
          batchAnswer(
            { status: 200, body: '[]' },
            { status: 200, body: '{}' },
            { status: 200, body: '[]' },
          ),
        );
      const responses = await Promise.all(pending);
      expect(responses.map((response) => response.status)).toStrictEqual([200, 200, 200]);
    },
  );

  it('carry a read two callers shared once, with both callers in the retry', async () => {
    const { tab, pending } = await failBatchOf(
      ['/api/instruments', '/api/instruments', '/api/me'],
      'refused',
    );
    tab.waitOutRetryDelay();

    expect(batchBody(tab.request(1))).toStrictEqual({
      reads: [
        { path: '/api/instruments', headers: {} },
        { path: '/api/me', headers: {} },
      ],
    });
    tab.request(1).answer(batchAnswer({ status: 200, body: '[]' }, { status: 200, body: '{}' }));
    const responses = await Promise.all(pending);
    expect(responses.map((response) => response.status)).toStrictEqual([200, 200, 200]);
  });

  it('answer the reads that succeeded at once, and retry only the one that failed', async () => {
    const tab = harness();
    const songs = tab.read('/api/songs');
    const profile = tab.read('/api/me');
    tab.closeTick();
    tab.request(0).answer(batchAnswer({ status: 500, body: '{}' }, { status: 200, body: '{}' }));

    expect((await profile).status).toBe(200);
    tab.waitOutRetryDelay();
    expect(tab.request(1).input).toBe(`${API_BASE}/api/songs`);
    tab.request(1).answer(new Response('[]', { status: 200 }));
    expect((await songs).status).toBe(200);
    expect(tab.failures).toStrictEqual([]);
  });

  it('hand a read that failed inside an answered batch its own answer, when it is no server error', async () => {
    const tab = harness();
    const songs = tab.read('/api/songs');
    const profile = tab.read('/api/me');
    tab.closeTick();
    tab.request(0).answer(batchAnswer({ status: 404, body: '{}' }, { status: 401, body: '{}' }));

    const responses = await Promise.all([songs, profile]);
    expect(responses.map((response) => response.status)).toStrictEqual([404, 401]);
    expect(tab.retryWaits).toHaveLength(0);
  });

  it('report nothing when the network drops a batch its retry then answers', async () => {
    const { tab, pending } = await failBatchOf(['/api/songs', '/api/me'], 'dropped');
    tab.waitOutRetryDelay();
    tab.request(1).answer(batchAnswer({ status: 200, body: '[]' }, { status: 200, body: '{}' }));

    await Promise.all(pending);
    expect(tab.failures).toStrictEqual([]);
  });

  it('try a read twice at most', async () => {
    const { tab, pending } = await failBatchOf(['/api/songs', '/api/me'], 'refused');
    tab.waitOutRetryDelay();
    tab.request(1).answer(new Response('{}', { status: 503 }));

    const responses = await Promise.all(pending);
    expect(responses.map((response) => response.status)).toStrictEqual([503, 503]);
    expect(tab.retryWaits).toHaveLength(0);
    expect(tab.sent).toHaveLength(2);
  });

  it('drop a retry that was waiting when the tab reset', async () => {
    const { tab } = await failBatchOf(['/api/songs', '/api/me'], 'refused');
    tab.transport.reset();
    tab.waitOutRetryDelay();

    expect(tab.sent).toHaveLength(1);
  });

  it('retry a lone GET the network dropped, once, as a GET', async () => {
    const { tab, pending } = await failBatchOf(['/api/songs'], 'dropped');
    tab.waitOutRetryDelay();

    expect(tab.request(1).input).toBe(`${API_BASE}/api/songs`);
    tab.request(1).answer(new Response('[]', { status: 200 }));
    const [songs] = await Promise.all(pending);
    expect(songs?.status).toBe(200);
  });

  it('hand over the version of the list, alone or in a batch', async () => {
    const tab = harness();
    const alone = tab.read('/api/songs');
    tab.closeTick();
    tab.request(0).answer(new Response('[]', { status: 200, headers: { etag: '"v1"' } }));
    expect((await alone).headers.get('etag')).toBe('"v1"');

    const together = ['/api/songs', '/api/me'].map((path) => tab.read(path));
    tab.closeTick();
    tab
      .request(1)
      .answer(batchAnswer({ status: 304, body: '', etag: '"v1"' }, { status: 200, body: '{}' }));
    const [songs, me] = await Promise.all(together);
    expect([songs?.status, songs?.headers.get('etag')]).toStrictEqual([304, '"v1"']);
    expect(me?.headers.get('etag')).toBeNull();
  });

  it.each([
    [503, 1],
    [404, 0],
  ])('after a lone GET answered %i, wait for %i retry', async (status, waits) => {
    const tab = harness();
    void tab.read('/api/songs');
    tab.closeTick();
    tab.request(0).answer(new Response('{}', { status }));
    await settle();

    expect(tab.retryWaits).toHaveLength(waits);
  });
});

function listenTo(controller: AbortController): () => boolean | undefined {
  const listen = vi.spyOn(controller.signal, 'addEventListener');
  return () => {
    const options = listen.mock.calls[0]?.[2];
    return typeof options === 'object' ? options.signal?.aborted : undefined;
  };
}

describe('a caller that stops waiting', () => {
  it('stops listening to its signal once it has its answer', async () => {
    const tab = harness();
    const controller = new AbortController();
    const hasStoppedListening = listenTo(controller);
    const songs = tab.read('/api/songs', { signal: controller.signal });
    tab.closeTick();
    expect(hasStoppedListening()).toBe(false);
    tab.request(0).answer(new Response('[]', { status: 200 }));
    await songs;
    await settle();

    expect(hasStoppedListening()).toBe(true);
  });

  it('stops listening to its signal once its read failed twice', async () => {
    const tab = harness();
    const controller = new AbortController();
    const hasStoppedListening = listenTo(controller);
    const songs = tab.read('/api/songs', { signal: controller.signal });
    tab.closeTick();
    tab.request(0).fail(new TypeError('Failed to fetch'));
    await settle();
    tab.waitOutRetryDelay();
    tab.request(1).fail(new TypeError('Failed to fetch'));
    await expect(songs).rejects.toThrow('Failed to fetch');
    await settle();

    expect(hasStoppedListening()).toBe(true);
  });

  it('rejects at once when its signal was already aborted, and sends nothing', async () => {
    const tab = harness();
    const controller = new AbortController();
    controller.abort('left the screen');

    await expect(tab.read('/api/songs', { signal: controller.signal })).rejects.toThrow(
      'left the screen',
    );
    tab.closeTick();
    expect(tab.sent).toHaveLength(0);
  });

  it('leaves the group before it leaves the tab', async () => {
    const tab = harness();
    const controller = new AbortController();
    const songs = tab.read('/api/songs', { signal: controller.signal });
    const profile = tab.read('/api/me');
    controller.abort('left the screen');
    tab.closeTick();

    await expect(songs).rejects.toThrow('left the screen');
    expect(tab.request(0).input).toBe(`${API_BASE}/api/me`);
    tab.request(0).answer(new Response('{}', { status: 200 }));
    expect((await profile).status).toBe(200);
  });

  it('rejects alone while its batch is in flight, and the others still get their answers', async () => {
    const tab = harness();
    const controller = new AbortController();
    const songs = tab.read('/api/songs', { signal: controller.signal });
    const profile = tab.read('/api/me');
    tab.closeTick();
    controller.abort('left the screen');
    tab.request(0).answer(batchAnswer({ status: 200, body: '[]' }, { status: 200, body: '{}' }));

    await expect(songs).rejects.toThrow('left the screen');
    expect((await profile).status).toBe(200);
  });
});

function slowBody(parts: readonly string[], waitMilliseconds: number): ReadableStream {
  const encoder = new TextEncoder();
  const left = [...parts];
  return new ReadableStream(
    {
      pull: (controller) =>
        new Promise<void>((resolve) => {
          setTimeout(() => {
            const part = left.shift();
            if (part === undefined) controller.close();
            else controller.enqueue(encoder.encode(part));
            resolve();
          }, waitMilliseconds);
        }),
    },
    { highWaterMark: 0 },
  );
}

const SILENT_NETWORK = { name: 'NetworkDropError', cause: { name: 'DeadlineError' } };

describe('a server that says nothing', () => {
  it.each([
    ['a lone read', ['/api/songs']],
    ['a batch', ['/api/songs', '/api/me']],
  ])('fails %s as a cut network, stops its request and frees its slot', async (_, paths) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const tab = harness();
    const outcomes = Promise.allSettled(paths.map((path) => tab.read(path)));
    tab.closeTick();
    void tab.read('/api/tasks');
    tab.closeTick();
    void tab.read('/api/streaks');
    tab.closeTick();

    await vi.advanceTimersByTimeAsync(LONGEST_ANSWER_WAIT_MS - 1);
    expect(tab.request(0).init?.signal?.aborted).toBe(false);
    expect(tab.sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);

    expect(await outcomes).toMatchObject(
      paths.map(() => ({ status: 'rejected', reason: SILENT_NETWORK })),
    );
    expect(tab.request(0).init?.signal?.aborted).toBe(true);
    expect(tab.request(2).input).toBe(`${API_BASE}/api/streaks`);
    expect(tab.retryWaits).toHaveLength(0);
    expect(tab.failures).toStrictEqual([]);
  });

  it('fails a read whose answer stops halfway', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const tab = harness();
    const outcome = Promise.allSettled([tab.read('/api/songs')]);
    tab.closeTick();
    tab.request(0).answer(new Response(slowBody(['["so'], LONGEST_ANSWER_WAIT_MS + 1)));
    await vi.advanceTimersByTimeAsync(LONGEST_ANSWER_WAIT_MS);

    expect(await outcome).toMatchObject([{ status: 'rejected', reason: SILENT_NETWORK }]);
  });

  it('leaves alone an answer that keeps coming, however long it takes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const tab = harness();
    const songs = tab.read('/api/songs');
    tab.closeTick();
    await vi.advanceTimersByTimeAsync(LONGEST_ANSWER_WAIT_MS - 1);
    const parts = ['["Été', ' indien', '"]'];
    tab.request(0).answer(new Response(slowBody(parts, LONGEST_ANSWER_WAIT_MS - 1)));
    await vi.advanceTimersByTimeAsync(LONGEST_ANSWER_WAIT_MS * 4);

    expect(await (await songs).json()).toStrictEqual(['Été indien']);
    expect(tab.request(0).init?.signal?.aborted).toBe(false);
  });

  it('reads a letter that two pieces of the answer share', async () => {
    const tab = harness();
    const songs = tab.read('/api/songs');
    tab.closeTick();
    const bytes = new TextEncoder().encode('"é"');
    const body = new ReadableStream({
      start: (controller) => {
        controller.enqueue(bytes.slice(0, 2));
        controller.enqueue(bytes.slice(2));
        controller.close();
      },
    });
    tab.request(0).answer(new Response(body));

    expect(await (await songs).json()).toBe('é');
  });

  it('reads an answer with no body as an empty one', async () => {
    const tab = harness();
    const songs = tab.read('/api/songs');
    tab.closeTick();
    tab.request(0).answer(new Response(null, { status: 200 }));

    expect(await (await songs).text()).toBe('');
  });
});

describe('the transport the client uses', () => {
  it('retries a refused batch once, a second later, as one batch', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const sent: string[] = [];
    const platformFetch = vi.fn<FetchResponse>((input) => {
      sent.push(typeof input === 'string' ? input : 'not a path');
      return Promise.resolve(new Response('{}', { status: 503 }));
    });
    vi.stubGlobal('fetch', platformFetch);
    const transport = createReadTransport({ apiBase: '', reportBatchFailure: () => undefined });
    const failed = [transport.send('/api/songs', READ_INIT), transport.send('/api/me', READ_INIT)];

    await vi.advanceTimersByTimeAsync(RETRY_DELAY_MS - 1);
    expect(sent).toStrictEqual(['/api/read-batch']);
    await vi.advanceTimersByTimeAsync(1);
    await Promise.all(failed);

    expect(sent).toStrictEqual(['/api/read-batch', '/api/read-batch']);
  });

  it('keeps a group open for a read issued a few promise turns later in the same task', async () => {
    const platformFetch = vi.fn<FetchResponse>(() =>
      Promise.resolve(batchAnswer({ status: 200, body: '1' }, { status: 200, body: '2' })),
    );
    vi.stubGlobal('fetch', platformFetch);
    const transport = createReadTransport({ apiBase: '', reportBatchFailure: () => undefined });

    const ticket = transport.send('/api/realtime/ticket', READ_INIT);
    await settle();
    const nextSession = transport.send('/api/sessions/next', READ_INIT);
    await Promise.all([ticket, nextSession]);

    expect(platformFetch).toHaveBeenCalledTimes(1);
    expect(platformFetch.mock.calls[0]?.[0]).toBe('/api/read-batch');
  });

  it('closes a group at the end of the task and reads the fetch of the moment', async () => {
    const platformFetch = vi.fn<FetchResponse>(() =>
      Promise.resolve(batchAnswer({ status: 200, body: '1' }, { status: 200, body: '2' })),
    );
    vi.stubGlobal('fetch', platformFetch);
    const transport = createReadTransport({ apiBase: '', reportBatchFailure: () => undefined });

    const answers = await Promise.all([
      transport.send('/api/songs', READ_INIT),
      transport.send('/api/me', READ_INIT),
    ]);

    expect(platformFetch).toHaveBeenCalledTimes(1);
    expect(platformFetch.mock.calls[0]?.[0]).toBe('/api/read-batch');
    expect(await Promise.all(answers.map((answer) => answer.json()))).toStrictEqual([1, 2]);
  });
});
