// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestRealtimeTicket } from './queries/realtime.queries';
import { api } from './api.client';
import { type FetchStub, jsonResponse, stubFetch } from './queries/queries.test-utils';
import { isServerSilent, noteServerSilent, onServerSilenceChange } from './server-silence.store';

const GRANT = { url: 'wss://socket.example/prod', ticket: 'signed' };
const PAST_THE_RETRY_MS = 1_500;

async function askForTicket(): Promise<unknown> {
  const grant = requestRealtimeTicket();
  await vi.advanceTimersByTimeAsync(PAST_THE_RETRY_MS);
  return await grant;
}

// @FollowsBlueprint test-pure-unit
describe('a server that gives no answer to the live connection', () => {
  let stub: FetchStub | null = null;

  function answerWith(answer: () => Promise<Response>): void {
    stub?.restore();
    stub = stubFetch(answer);
  }

  afterEach(async () => {
    answerWith(() => Promise.resolve(jsonResponse({})));
    await askForTicket();
    stub?.restore();
    vi.useRealTimers();
  });

  it('is silent from the first cut ticket until the next one is given, and says each once', async () => {
    vi.useFakeTimers();
    const heard: boolean[] = [];
    const stop = onServerSilenceChange((isSilent) => heard.push(isSilent));
    answerWith(() => Promise.reject(new TypeError('Failed to fetch')));

    expect(await askForTicket()).toBeNull();
    expect(await askForTicket()).toBeNull();
    expect(isServerSilent()).toBe(true);

    answerWith(() => Promise.resolve(jsonResponse(GRANT)));
    expect(await askForTicket()).toStrictEqual(GRANT);
    expect(isServerSilent()).toBe(false);
    expect(heard).toStrictEqual([true, false]);
    stop();
  });

  it.each([401, 500, 503])('is not silent when the ticket is refused with %i', async (status) => {
    vi.useFakeTimers();
    answerWith(() => Promise.resolve(jsonResponse({}, status)));

    expect(await askForTicket()).toBeNull();
    expect(isServerSilent()).toBe(false);
  });

  it('is heard again through any other answer', async () => {
    vi.useFakeTimers();
    noteServerSilent();
    answerWith(() => Promise.resolve(jsonResponse({ songs: [] })));
    const songs = api.api.songs.$get();
    await vi.advanceTimersByTimeAsync(PAST_THE_RETRY_MS);
    await songs;

    expect(isServerSilent()).toBe(false);
  });
});
