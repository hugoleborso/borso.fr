import { READ_BATCH_PATH, type BatchedAnswer, type BatchedRead } from '@domain/read-batch.core';
import { stretchTexts } from '../../../../scripts/quality/screen-walk.core';
import { READS } from './reads.fixture';

export type NetworkMood = 'seeded' | 'long' | 'empty' | 'pending' | 'failed';

const FAILED_STATUS = 403;
const NOT_FOUND_STATUS = 404;
const ORIGIN = 'http://fixtures.test';

const PATTERNS = Object.entries(READS).map(([name, read]) => {
  const [method, path] = name.includes(' ') ? name.split(' ') : ['GET', name];
  return {
    method,
    read,
    expression: new RegExp(`^${(path ?? '').replaceAll(/:\w+/gu, '([^/]+)')}$`, 'u'),
  };
});

function emptyLists(value: unknown): unknown {
  if (Array.isArray(value)) return [];
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, emptyLists(inner)]));
}

export interface TypedNetwork {
  readonly unanswered: readonly string[];
  readonly failed: readonly string[];
  readonly countPending: () => number;
  readonly restore: () => void;
}

export function answerFromFixtures(
  mood: NetworkMood,
  longTexts: Readonly<Record<string, number>>,
  kept: readonly string[] = ['/api/me', '/api/instruments'],
): TypedNetwork {
  const original = globalThis.fetch;
  const unanswered: string[] = [];
  const failed: string[] = [];
  let pending = 0;

  function readOne(method: string, path: string): BatchedAnswer {
    const url = new URL(path, ORIGIN);
    const json = (status: number, body: unknown): BatchedAnswer => ({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
    if (mood === 'failed' && !kept.includes(url.pathname)) {
      failed.push(path);
      return json(FAILED_STATUS, { error: 'fixture-failure' });
    }
    for (const pattern of PATTERNS) {
      const match = pattern.method === method ? pattern.expression.exec(url.pathname) : null;
      if (match === null) continue;
      const answer = pattern.read(match.slice(1), url.searchParams);
      if (answer === null) {
        if (!url.pathname.startsWith('/api/transition-comments'))
          unanswered.push(`${path} (no such record)`);
        return json(NOT_FOUND_STATUS, { error: 'not-found' });
      }
      if (mood === 'long') return json(200, stretchTexts(answer, longTexts));
      if (mood === 'empty' && !kept.includes(url.pathname)) return json(200, emptyLists(answer));
      return json(200, answer);
    }
    unanswered.push(`${method} ${path}`);
    return json(NOT_FOUND_STATUS, { error: 'no-fixture' });
  }

  async function answer(request: Request): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    if (mood === 'pending' && !kept.includes(pathname) && pathname !== READ_BATCH_PATH)
      return await new Promise<Response>(() => undefined);
    if (pathname !== READ_BATCH_PATH) {
      const { status, contentType, body } = readOne(request.method, `${pathname}${search}`);
      return new Response(body, { status, headers: { 'content-type': contentType ?? '' } });
    }
    const { reads }: { reads: readonly BatchedRead[] } = await request.json();
    if (mood === 'pending' && reads.some(({ path }) => !kept.includes(path)))
      return await new Promise<Response>(() => undefined);
    return Response.json({ answers: reads.map(({ path }) => readOne('GET', path)) });
  }

  globalThis.fetch = async (input, init) => {
    const request =
      input instanceof Request
        ? input
        : new Request(new URL(String(input), globalThis.location.origin), init);
    if (!new URL(request.url).pathname.startsWith('/api')) return await original(input, init);
    pending += 1;
    const response = await answer(request);
    pending -= 1;
    return response;
  };
  return {
    unanswered,
    failed,
    countPending: () => pending,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}
