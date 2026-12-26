// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LONGEST_ANSWER_WAIT_MS } from './band/deadline.utils';
import { requestRealtimeTicket } from './queries/realtime.queries';
import { api } from './api.client';
import { deferred, type FetchStub, jsonResponse, stubFetch } from './queries/queries.test-utils';
import { isServerSilentSince, onServerSilenceChange, readTicketCut } from './server-silence.store';

const GRANT = { url: 'wss://socket.example/prod', ticket: 'signed' };
const PAST_THE_RETRY_MS = 1_500;

function isTicketUnanswered(): boolean {
  return isServerSilentSince(readTicketCut());
}

function failToReach(): Promise<Response> {
  return Promise.reject(new TypeError('Failed to fetch'));
}

function neverAnswer(): Promise<Response> {
  return new Promise(() => undefined);
}

async function askForTicket(): Promise<unknown> {
  const grant = requestRealtimeTicket();
  await vi.advanceTimersByTimeAsync(PAST_THE_RETRY_MS);
  return await grant;
}

async function readSongs(): Promise<unknown> {
  const reading = api.api.songs.$get().catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(PAST_THE_RETRY_MS);
  return await reading;
}

// @FollowsBlueprint test-pure-unit
describe('a server that gives no answer', () => {
  let stub: FetchStub | null = null;

  function answerWith(answer: (request: Request) => Promise<Response>): void {
    stub?.restore();
    stub = stubFetch(answer);
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(async () => {
    answerWith(() => Promise.resolve(jsonResponse({})));
    await readSongs();
    stub?.restore();
    vi.useRealTimers();
  });

  it('is silent from the first cut ticket until the next one is given', async () => {
    answerWith(failToReach);
    expect(await askForTicket()).toBeNull();
    expect(isTicketUnanswered()).toBe(true);
    expect(await askForTicket()).toBeNull();
    expect(isTicketUnanswered()).toBe(true);

    answerWith(() => Promise.resolve(jsonResponse(GRANT)));
    const heard = vi.fn<() => void>();
    const stop = onServerSilenceChange(heard);
    expect(await askForTicket()).toStrictEqual(GRANT);
    stop();
    expect(isTicketUnanswered()).toBe(false);
    expect(heard).toHaveBeenCalledOnce();
  });

  it('says so when a ticket is cut', async () => {
    answerWith(failToReach);
    const heard = vi.fn<() => void>();
    const stop = onServerSilenceChange(heard);
    await askForTicket();
    stop();
    expect(heard).toHaveBeenCalledOnce();
  });

  it.each([401, 500, 503])('is not silent when the ticket is refused with %i', async (status) => {
    answerWith(() => Promise.resolve(jsonResponse({}, status)));
    expect(await askForTicket()).toBeNull();
    expect(isTicketUnanswered()).toBe(false);
  });

  it('is heard again through any other answer', async () => {
    answerWith(failToReach);
    await askForTicket();
    const cutRead = await readSongs();
    expect(isServerSilentSince(cutRead)).toBe(true);

    answerWith(() => Promise.resolve(jsonResponse({ songs: [] })));
    await readSongs();
    expect(isTicketUnanswered()).toBe(false);
    expect(isServerSilentSince(cutRead)).toBe(false);
  });

  it.each([
    ['answered another request meanwhile', true, false],
    ['answered nothing meanwhile', false, true],
  ])('with a ticket cut at its deadline, when it %s', async (_case, isAnswering, isSilent) => {
    answerWith(neverAnswer);
    const grant = requestRealtimeTicket();
    await vi.advanceTimersByTimeAsync(PAST_THE_RETRY_MS);
    const answered = deferred<Response>();
    globalThis.fetch = () => answered.promise;
    void api.api.songs.$get().catch(() => undefined);
    await vi.advanceTimersByTimeAsync(PAST_THE_RETRY_MS);
    if (isAnswering) answered.resolve(jsonResponse({ songs: [] }));
    await vi.advanceTimersByTimeAsync(LONGEST_ANSWER_WAIT_MS - PAST_THE_RETRY_MS);
    expect(await grant).toBeNull();
    expect(isTicketUnanswered()).toBe(isSilent);
  });

  it('is not silent for a read its own screen gave up', async () => {
    answerWith(neverAnswer);
    const leaving = new AbortController();
    const reading = api.api.songs.$get({}, { init: { signal: leaving.signal } });
    const failure = reading.catch((error: unknown) => error);
    leaving.abort();
    const error = await failure;
    expect(error).toBeInstanceOf(Error);
    expect(isServerSilentSince(error)).toBe(false);
  });
});
