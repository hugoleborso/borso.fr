import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnswerShapes } from './answer-shape.core';
import {
  AnswerOfAnotherVersionError,
  checkAnswers,
  createApiClient,
  describeBuiltAnswers,
  isKeptAnswerReadable,
} from './api-client.adapter';

const SHAPES: AnswerShapes = {
  composed: [{ fields: { deezerAlbumId: 'string' } }],
  routes: { 'GET /api/song': 0, 'POST /api/song': 0 },
};
const OF_THIS_VERSION = { deezerAlbumId: '302127' };
const OF_AN_EARLIER_VERSION = { releaseId: '302127' };

const router = new Hono().get('/api/song', (context) => context.json({ deezerAlbumId: 'typed' }));

function answerInTurn(...bodies: readonly unknown[]) {
  const answers = [...bodies];
  return vi.fn<typeof fetch>(() => {
    const body = answers.shift();
    return Promise.resolve(body instanceof Response ? body : Response.json(body));
  });
}

// @FollowsBlueprint test-node-adapter
describe('an answer read by the site', () => {
  const reportError = vi.fn();
  const tellNewVersion = vi.fn();

  beforeEach(() => {
    tellNewVersion.mockClear();
    vi.stubGlobal('reportError', reportError.mockClear());
  });

  afterEach(() => vi.unstubAllGlobals());

  it('is handed over when it has the shape this version reads', async () => {
    const send = answerInTurn(OF_THIS_VERSION);
    const response = await checkAnswers(SHAPES, send, tellNewVersion)('/api/song');
    expect(await response.json()).toEqual(OF_THIS_VERSION);
    expect(send).toHaveBeenCalledOnce();
  });

  it('is asked again past every cache when a phone kept it from an earlier version', async () => {
    const send = answerInTurn(OF_AN_EARLIER_VERSION, OF_THIS_VERSION);
    const response = await checkAnswers(
      SHAPES,
      send,
      tellNewVersion,
    )('/api/song', { credentials: 'include' });
    expect(await response.json()).toEqual(OF_THIS_VERSION);
    expect(send.mock.lastCall).toEqual(['/api/song', { credentials: 'include', cache: 'reload' }]);
    expect(reportError).not.toHaveBeenCalled();
    expect(tellNewVersion).not.toHaveBeenCalled();
  });

  it.each([
    ['is still in another shape', OF_AN_EARLIER_VERSION],
    ['is a failure', Response.json(OF_THIS_VERSION, { status: 503 })],
  ])(
    'is refused and reported in a page left open through a deploy, when the second answer %s',
    async (_case, second) => {
      const send = answerInTurn(OF_AN_EARLIER_VERSION, second);
      const response = await checkAnswers(
        SHAPES,
        send,
        tellNewVersion,
      )(new URL('https://a.fr/api/song'));
      const refusal = new AnswerOfAnotherVersionError('GET /api/song');
      expect(refusal.name).toBe('AnswerOfAnotherVersionError');
      await expect(response.json()).rejects.toThrow(refusal);
      expect(reportError).toHaveBeenCalledExactlyOnceWith(refusal);
      expect(tellNewVersion).toHaveBeenCalledOnce();
    },
  );

  it('is reported once for a screen that asks every second, and told each time', async () => {
    const send = answerInTurn(...Array.from({ length: 4 }, () => OF_AN_EARLIER_VERSION));
    const read = checkAnswers(SHAPES, send, tellNewVersion);
    await expect((await read('/api/song')).json()).rejects.toThrow(AnswerOfAnotherVersionError);
    await expect((await read('/api/song')).json()).rejects.toThrow(AnswerOfAnotherVersionError);
    expect(reportError).toHaveBeenCalledOnce();
    expect(tellNewVersion).toHaveBeenCalledTimes(2);
  });

  it('never sends a write twice', async () => {
    const send = answerInTurn(OF_AN_EARLIER_VERSION, OF_THIS_VERSION);
    const response = await checkAnswers(
      SHAPES,
      send,
      tellNewVersion,
    )('/api/song', { method: 'post' });
    await expect(response.json()).rejects.toThrow('POST /api/song');
    expect(send).toHaveBeenCalledOnce();
  });

  it('is left alone when it is a failure or comes from a route outside the router', async () => {
    const failure = { error: 'unknown' };
    const send = answerInTurn(Response.json(failure, { status: 404 }), failure);
    const read = checkAnswers(SHAPES, send, tellNewVersion);
    expect(await (await read('/api/song')).json()).toEqual(failure);
    expect(await (await read(new Request('https://a.fr/api/other'))).json()).toEqual(failure);
  });
});

describe('createApiClient', () => {
  const tellNewVersion = vi.fn();

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('checks each answer against the shapes the build wrote', async () => {
    vi.stubGlobal('__ANSWER_SHAPES__', SHAPES);
    vi.stubGlobal('reportError', vi.fn());
    const send = answerInTurn(OF_AN_EARLIER_VERSION, OF_AN_EARLIER_VERSION);
    const client = createApiClient<typeof router>('https://a.fr', { fetch: send, tellNewVersion });
    const response = await client.api.song.$get();
    await expect(response.json()).rejects.toThrow(AnswerOfAnotherVersionError);
    expect(tellNewVersion).toHaveBeenCalledOnce();
    expect(Object.keys(describeBuiltAnswers(['/api/song']))).toEqual([
      'GET /api/song',
      'POST /api/song',
    ]);
    expect(isKeptAnswerReadable(['/api/song'], OF_THIS_VERSION)).toBe(true);
    expect(isKeptAnswerReadable(['/api/song'], OF_AN_EARLIER_VERSION)).toBe(false);
  });

  it('reads through the browser and checks nothing on a local server, where both sides are one version', async () => {
    const send = answerInTurn(OF_AN_EARLIER_VERSION);
    vi.stubGlobal('fetch', send);
    const client = createApiClient<typeof router>('https://a.fr', {
      init: { mode: 'cors' },
      tellNewVersion,
    });
    expect(await (await client.api.song.$get()).json()).toEqual(OF_AN_EARLIER_VERSION);
    expect(send).toHaveBeenCalledWith(
      'https://a.fr/api/song',
      expect.objectContaining({ mode: 'cors' }),
    );
    expect(isKeptAnswerReadable([], OF_AN_EARLIER_VERSION)).toBe(true);
    expect(describeBuiltAnswers(['/api/song'])).toEqual({});
  });

  it('refuses to start a built site that carries no shape', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => createApiClient('https://a.fr', { tellNewVersion })).toThrow('readAnswerShapes()');
  });
});
