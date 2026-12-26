// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { BandProvider } from '../band/band-provider.test-utils';
import { EMPTY_BAND_ANSWERS } from '../band/fake-band-server.test-utils';
import { stubBand, whenBandIsRead } from '../band/band-start.test-utils';
import type { QueuedTake } from '../take-queue.core';
import {
  createIsolatedQueryClient,
  flushMicrotasks,
  jsonResponse,
  stubFetch,
} from './queries.test-utils';
import {
  createTakeRecord,
  type ListedTake,
  signTakeUpload,
  useTakeComments,
  useTakesOfSession,
  useTakesOfSong,
  writeCreatedTake,
} from './takes.queries';

const SONG_ID = '11111111-1111-4111-8111-111111111111';
const SESSION_ID = '33333333-3333-4333-8333-333333333333';
const TAKE_ID = '22222222-2222-4222-8222-222222222222';

function listedTake(id: string, recordedAt: string, commentCount = 0): ListedTake {
  return {
    id,
    songId: SONG_ID,
    sessionId: null,
    memberId: 'member-1',
    authorName: 'Hugo',
    objectKey: `take/${SONG_ID}/${id}.webm`,
    contentType: 'audio/webm',
    durationSeconds: 120,
    recordedAt,
    createdAt: recordedAt,
    commentCount,
  };
}

const QUEUED: QueuedTake = {
  id: TAKE_ID,
  songId: SONG_ID,
  sessionId: null,
  recordedAt: '2026-10-23T17:00:00.000Z',
  durationSeconds: 137,
  contentType: 'audio/webm',
  byteLength: 2_048,
  source: 'live',
  upload: null,
  isUploaded: false,
  wasDeferred: false,
  hasFailed: false,
  isFromPracticeMode: false,
};

const activeStubs: ReturnType<typeof stubFetch>[] = [];

function stubTransport(handler: (request: Request) => Promise<Response>) {
  const transportStub = stubFetch(handler);
  activeStubs.push(transportStub);
  return transportStub;
}

afterEach(() => {
  cleanup();
  for (const transportStub of activeStubs.splice(0).reverse()) transportStub.restore();
});

const NEWER = listedTake('b', '2026-10-18T18:00:00.000Z', 9);
const OLDER = listedTake('a', '2026-10-02T18:00:00.000Z');
const AT_THE_PRACTICE = {
  ...listedTake('c', '2026-10-14T18:00:00.000Z'),
  songId: 'another-song',
  sessionId: SESSION_ID,
};

function comment(id: string, takeId: string, createdAt: string) {
  return {
    id,
    takeId,
    memberId: 'member-1',
    authorName: 'Hugo',
    body: id,
    atSeconds: 1,
    createdAt,
  };
}

const LISTS = {
  '/api/takes': { takes: [OLDER, NEWER, AT_THE_PRACTICE] },
  '/api/takes/comments': {
    comments: [
      comment('second', 'b', '2026-10-19T18:00:00.000Z'),
      comment('first', 'b', '2026-10-18T19:00:00.000Z'),
      comment('elsewhere', 'a', '2026-10-18T19:00:00.000Z'),
    ],
  },
};

async function open<Opened>(useOpened: () => Opened, stub = stubBand(LISTS)) {
  activeStubs.push(stub);
  const client = createIsolatedQueryClient();
  const { result } = renderHook(useOpened, {
    wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
      <BandProvider client={client}>{children}</BandProvider>
    ),
  });
  await whenBandIsRead(client);
  return result;
}

async function refuseTakes(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/takes') return jsonResponse({ error: 'refused' }, 404);
  return jsonResponse(EMPTY_BAND_ANSWERS[pathname] ?? {});
}

function listIds(rows: readonly { readonly id: string }[] | undefined): readonly string[] {
  return (rows ?? []).map(({ id }) => id);
}

// @FollowsBlueprint test-query-hook
describe('the takes on the phone', () => {
  it('lists those of one song from the newest, each with the comments the phone holds', async () => {
    const takes = await open(() => useTakesOfSong(SONG_ID));
    expect(takes.current.data?.takes.map(({ id, commentCount }) => [id, commentCount])).toEqual([
      ['b', 2],
      ['a', 1],
    ]);
  });

  it('keeps the count of the server while the comments are not read', async () => {
    const takes = await open(
      () => useTakesOfSong(SONG_ID),
      stubBand({ ...LISTS, '/api/takes/comments': {} }),
    );
    expect(takes.current.data?.takes[0]?.commentCount).toBe(9);
  });

  it('lists those of one session alone', async () => {
    const takes = await open(() => useTakesOfSession(SESSION_ID));
    expect(listIds(takes.current.data?.takes)).toEqual(['c']);
  });

  it('lists the comments of one take from the first said', async () => {
    const comments = await open(() => useTakeComments('b'));
    expect(listIds(comments.current.data?.comments)).toEqual(['first', 'second']);
  });

  it('places a take the server just created where it was recorded', async () => {
    const takes = await open(() => useTakesOfSong(SONG_ID));
    act(() => writeCreatedTake(listedTake('new', '2026-10-14T18:00:00.000Z')));
    await waitFor(() => expect(listIds(takes.current.data?.takes)).toEqual(['b', 'new', 'a']));
  });

  it('does not take the list for read when a take is created before it was', async () => {
    const takes = await open(() => useTakesOfSong(SONG_ID), stubFetch(refuseTakes));
    await act(async () => {
      writeCreatedTake(NEWER);
      await flushMicrotasks();
    });
    expect(takes.current.data).toBeUndefined();
  });

  it('creates a take while nobody is signed in, without failing', () => {
    expect(() => writeCreatedTake(NEWER)).not.toThrow();
  });
});

describe('signTakeUpload', () => {
  it('asks for an address bound to the take length and answers it', async () => {
    const signed = {
      uploadUrl: 'https://bucket.test/put',
      objectKey: `take/${SONG_ID}/${TAKE_ID}.webm`,
      expiresAt: '2026-10-23T18:05:00.000Z',
    };
    const stub = stubTransport(() => Promise.resolve(jsonResponse(signed)));

    expect(await signTakeUpload(QUEUED)).toEqual({ kind: 'ok', value: signed });
    expect(await stub.calls[0]?.json()).toEqual({
      takeId: TAKE_ID,
      songId: SONG_ID,
      contentType: 'audio/webm',
      contentLength: 2_048,
    });
  });

  it('answers the status of a refusal, and no status when the network fails', async () => {
    stubTransport(() => Promise.resolve(jsonResponse({ error: 'song-not-found' }, 404)));
    expect(await signTakeUpload(QUEUED)).toEqual({ kind: 'failed', status: 404 });
    stubTransport(() => Promise.reject(new TypeError('offline')));
    expect(await signTakeUpload(QUEUED)).toEqual({ kind: 'failed', status: null });
  });

  it('refuses an answer that carries no address', async () => {
    stubTransport(() => Promise.resolve(jsonResponse({ error: 'song-not-found' }, 200)));
    expect(await signTakeUpload(QUEUED)).toEqual({ kind: 'failed', status: 200 });
  });
});

describe('createTakeRecord', () => {
  const BODY = {
    id: TAKE_ID,
    objectKey: `take/${SONG_ID}/${TAKE_ID}.webm`,
    songId: SONG_ID,
    sessionId: null,
    recordedAt: QUEUED.recordedAt,
    durationSeconds: 137,
    contentType: 'audio/webm' as const,
    source: 'live' as const,
    queued: false,
  };

  it('answers the take the server created', async () => {
    const created = listedTake(TAKE_ID, QUEUED.recordedAt);
    stubTransport(() => Promise.resolve(jsonResponse({ take: created }, 201)));
    expect(await createTakeRecord(BODY)).toEqual({ kind: 'ok', value: created });
  });

  it('answers the status of a refusal, and no status when the network fails', async () => {
    stubTransport(() => Promise.resolve(jsonResponse({ error: 'song-not-found' }, 404)));
    expect(await createTakeRecord(BODY)).toEqual({ kind: 'failed', status: 404 });
    stubTransport(() => Promise.reject(new TypeError('offline')));
    expect(await createTakeRecord(BODY)).toEqual({ kind: 'failed', status: null });
  });
});
