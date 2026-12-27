import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { json } from 'node:stream/consumers';
import {
  emptyLists,
  findAnswer,
  selectLongestTexts,
  stretchTexts,
  type Visit,
} from './screen-walk.core';
import type { Refusal, ScreenWalk } from './screen-walk.types';

const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.mjs': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const NOT_FOUND = 404;
const FOUND = 200;
const FAILED = 500;

export interface AnswerServer {
  readonly url: string;
  readonly unanswered: Set<string>;
  readonly refusedReads: Map<string, number>;
  readonly close: () => void;
}

function isRefusal(answer: unknown): answer is Refusal {
  return typeof answer === 'object' && answer !== null && 'refusedWith' in answer;
}

export async function startAnswerServer(
  folder: string,
  walk: ScreenWalk,
  visit: Visit,
): Promise<AnswerServer> {
  const unanswered = new Set<string>();
  const refusedReads = new Map<string, number>();

  const read = (method: string, path: string, body: unknown): { status: number; body: string } => {
    const { pathname, searchParams: query } = new URL(path, 'http://answers.test');
    const found = findAnswer(visit.answers, method, pathname);
    if (found === null) {
      unanswered.add(`${method} ${pathname}`);
      return { status: NOT_FOUND, body: '{"error":"no-answer"}' };
    }
    const { data } = visit;
    const answer = found.answer({ params: found.params, query, body, data });
    if (isRefusal(answer)) {
      if (method === 'GET') refusedReads.set(`GET ${pathname}`, answer.refusedWith);
      return { status: answer.refusedWith, body: JSON.stringify(answer.body) };
    }
    if (data === 'extreme')
      return {
        status: FOUND,
        body: JSON.stringify(
          stretchTexts(answer, selectLongestTexts(found.route, walk.longestTexts)),
        ),
      };
    const isEmptied = data === 'none' && !visit.keptFull.includes(found.route);
    return { status: FOUND, body: JSON.stringify(isEmptied ? emptyLists(answer) : answer) };
  };

  const answerRequest = async (request: IncomingMessage, response: ServerResponse) => {
    const { method = 'GET', url: path = '/' } = request;
    const body: unknown = method === 'GET' ? null : await json(request).catch(() => null);
    const isBatch =
      walk.batch !== undefined && `${method} ${path.split('?')[0] ?? ''}` === walk.batch.route;
    const answer =
      walk.batch !== undefined && isBatch
        ? {
            status: FOUND,
            body: JSON.stringify(
              walk.batch.join(walk.batch.listPaths(body).map((one) => read('GET', one, null))),
            ),
          }
        : read(method, path, body);
    response.writeHead(answer.status, { 'content-type': 'application/json' }).end(answer.body);
  };

  const findFile = (path: string): string | null => {
    const file = join(folder, normalize(decodeURIComponent(path)));
    if (existsSync(file) && statSync(file).isFile()) return file;
    const index = join(file, 'index.html');
    if (existsSync(index)) return index;
    return extname(path) === '' ? join(folder, 'index.html') : null;
  };

  const server = createServer((request, response) => {
    const [path = '/'] = (request.url ?? '/').split('?');
    const file = request.method === 'GET' && !path.startsWith('/api') ? findFile(path) : null;
    if (file === null) {
      answerRequest(request, response).catch((error: unknown) => {
        unanswered.add(`${request.method ?? 'GET'} ${path} (its answer throws ${String(error)})`);
        response.writeHead(FAILED).end();
      });
      return;
    }
    response.writeHead(FOUND, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('the server has no port');
  const { port } = address;
  return {
    url: `http://localhost:${String(port)}`,
    unanswered,
    refusedReads,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
