import * as Sentry from '@sentry/react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { startErrorReporting } from './error-reporting.adapter';

const ONE_TIME_TOKEN = 'one-time-reset-token';
const FLUSH_TIMEOUT_MILLISECONDS = 2_000;

const sentBodies: string[] = [];

async function recordSending(_address: string, request: RequestInit): Promise<Response> {
  sentBodies.push(await new Response(request.body).text());
  return new Response('{}');
}

const sendingThatLooksNative = recordSending.bind(null);

beforeAll(async () => {
  vi.stubGlobal('fetch', sendingThatLooksNative);
  window.history.replaceState(null, '', `/account?reset=${ONE_TIME_TOKEN}`);
  startErrorReporting({
    app: 'an-app',
    dsn: 'https://publickey@o1.ingest.de.sentry.io/2',
    stage: 'prod',
    apiBase: '',
  });
  const failure = new Error('the board broke');
  window.dispatchEvent(new ErrorEvent('error', { error: failure, message: failure.message }));
  Sentry.getActiveSpan()?.end();
  await Sentry.flush(FLUSH_TIMEOUT_MILLISECONDS);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-pure-unit
it('sends an error nobody caught, with the application it broke in', () => {
  const sentErrors = sentBodies.filter((body) => body.includes('the board broke'));

  expect(sentErrors).toHaveLength(1);
  expect(sentErrors[0]).toContain('"app":"an-app"');
});

it('sends the page load, with the application it opened', () => {
  const sentPageLoads = sentBodies.filter((body) => body.includes('"value":"pageload"'));

  expect(sentPageLoads).toHaveLength(1);
  expect(sentPageLoads[0]).toContain('"app":{"value":"an-app"');
});

it('keeps the one-time token of a reset link out of everything it sends', () => {
  expect(sentBodies.join('\n')).toContain('/account');
  expect(sentBodies.join('\n')).not.toContain(ONE_TIME_TOKEN);
});
