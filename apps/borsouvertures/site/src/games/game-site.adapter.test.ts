import { describe, expect, it } from 'vitest';
import {
  GameImportFailedError,
  type GameSiteConnection,
  readChesscomMonth,
  readChesscomMonths,
  readLichessPage,
} from './game-site.adapter';

const EVERY_GAME = { since: null, until: null };

function buildConnection(answer: () => Promise<Response>, isOnline = true) {
  const requests: { url: string; options: RequestInit }[] = [];
  const connection: GameSiteConnection = {
    fetch: (url, options) => {
      requests.push({ url, options });
      return answer();
    },
    readIsOnline: () => isOnline,
  };
  return { connection, requests, signal: new AbortController().signal };
}

function answerWith(body: string, status = 200) {
  return buildConnection(async () => await Promise.resolve(new Response(body, { status })));
}

async function failFetch(): Promise<Response> {
  return await Promise.reject(new TypeError('Failed to fetch'));
}

// @FollowsBlueprint test-node-adapter
describe('the Chess.com requests', () => {
  it('list the months, revalidating what the browser holds', async () => {
    const { connection, requests, signal } = answerWith(
      '{"archives":["https://api.chess.com/pub/player/ab/games/2026/11"]}',
    );
    await expect(readChesscomMonths(connection, 'ab', signal)).resolves.toEqual({
      outcome: 'read',
      value: ['2026/11'],
    });
    expect(requests).toEqual([
      {
        url: 'https://api.chess.com/pub/player/ab/games/archives',
        options: { headers: { Accept: 'application/json' }, cache: 'no-cache', signal },
      },
    ]);
  });

  it('read one month', async () => {
    const { connection, requests, signal } = answerWith('{"games":[]}');
    await expect(readChesscomMonth(connection, 'ab', '2026/11', signal)).resolves.toEqual({
      outcome: 'read',
      value: { kind: 'listed', candidates: [] },
    });
    expect(requests).toEqual([
      {
        url: 'https://api.chess.com/pub/player/ab/games/2026/11',
        options: { headers: { Accept: 'application/json' }, cache: 'no-cache', signal },
      },
    ]);
  });

  it.each([404, 410])('name a player the site answers %i for', async (status) => {
    const { connection, signal } = answerWith('{}', status);
    await expect(readChesscomMonths(connection, 'ab', signal)).resolves.toEqual({
      outcome: 'unknown-player',
    });
    await expect(readChesscomMonth(connection, 'ab', '2026/11', signal)).resolves.toEqual({
      outcome: 'read',
      value: { kind: 'missing' },
    });
  });

  it.each([
    [403, 'refused'],
    [429, 'refused'],
    [500, 'unreadable'],
  ])('name the status %i as %s', async (status, outcome) => {
    const { connection, signal } = answerWith('{}', status);
    const failure = { outcome, status: String(status) };
    await expect(readChesscomMonths(connection, 'ab', signal)).resolves.toEqual(failure);
    await expect(readChesscomMonth(connection, 'ab', '2026/11', signal)).resolves.toEqual(failure);
    await expect(readLichessPage(connection, 'ab', EVERY_GAME, signal)).resolves.toEqual(failure);
  });

  it.each(['<html>', '{"changed":true}'])('name the body %s as unreadable', async (body) => {
    const { connection, signal } = answerWith(body);
    const failure = { outcome: 'unreadable', status: '200' };
    await expect(readChesscomMonths(connection, 'ab', signal)).resolves.toEqual(failure);
    await expect(readChesscomMonth(connection, 'ab', '2026/11', signal)).resolves.toEqual(failure);
    await expect(readLichessPage(connection, 'ab', EVERY_GAME, signal)).resolves.toEqual(failure);
  });
});

describe('a request nobody answered', () => {
  it('is offline without a network', async () => {
    const { connection, signal } = buildConnection(failFetch, false);
    await expect(readChesscomMonths(connection, 'ab', signal)).resolves.toEqual({
      outcome: 'offline',
    });
  });

  it('is a refusal with one, because a refusal without its headers looks the same', async () => {
    const { connection, signal } = buildConnection(failFetch);
    await expect(readChesscomMonths(connection, 'ab', signal)).resolves.toEqual({
      outcome: 'refused',
      status: 'unanswered',
    });
  });

  it('is stopped once the reader stopped the import', async () => {
    const { connection } = buildConnection(failFetch, false);
    await expect(readChesscomMonths(connection, 'ab', AbortSignal.abort())).resolves.toEqual({
      outcome: 'stopped',
    });
  });
});

describe('the Lichess requests', () => {
  it('ask for a page of 100 games with their clocks', async () => {
    const { connection, requests, signal } = answerWith('');
    await expect(readLichessPage(connection, 'ab', EVERY_GAME, signal)).resolves.toEqual({
      outcome: 'read',
      value: { candidates: [], createdAts: [] },
    });
    await readLichessPage(connection, 'ab', { since: 0, until: 9 }, signal);
    expect(requests.map((request) => request.url)).toEqual([
      'https://lichess.org/api/games/user/ab?clocks=true&max=100',
      'https://lichess.org/api/games/user/ab?clocks=true&max=100&since=0&until=9',
    ]);
    expect(requests[0]?.options).toEqual({
      headers: { Accept: 'application/x-ndjson' },
      cache: 'no-store',
      signal,
    });
  });

  it('name an unknown player', async () => {
    const { connection, signal } = answerWith('{"error":"Not found"}', 404);
    await expect(readLichessPage(connection, 'ab', EVERY_GAME, signal)).resolves.toEqual({
      outcome: 'unknown-player',
    });
  });
});

describe('GameImportFailedError', () => {
  it('carries the site and the status as tags', () => {
    expect(new GameImportFailedError('chesscom', '403')).toMatchObject({
      name: 'GameImportFailedError',
      message: 'The import of games from chesscom failed with 403.',
      tags: { site: 'chesscom', status: '403' },
    });
  });
});
