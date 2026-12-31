/** @DependsOnExternal own-api */

import type { Hono } from 'hono';
import { hc } from 'hono/client';
import {
  type AnswerShapes,
  type DescribedAnswers,
  describeAnswersUnder,
  isReadAnswerUnder,
  isShapedAs,
  selectAnsweredRoute,
} from './answer-shape.core';

declare const __ANSWER_SHAPES__: AnswerShapes | undefined;

type SendRequest = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface ApiClientOptions {
  readonly tellNewVersion: () => void;
  readonly init?: RequestInit;
  readonly fetch?: SendRequest;
}

const READ_METHOD = 'GET';
const NO_SHAPES =
  'The build carries no answer shapes: add readAnswerShapes() of @borso/shared/build/answer-shapes to the plugins of vite.config.ts';

export class AnswerOfAnotherVersionError extends Error {
  override readonly name = 'AnswerOfAnotherVersionError';
  constructor(route: string) {
    super(`${route} answered in a shape this version of the site does not read`);
  }
}

function readBuiltShapes(): AnswerShapes | null {
  if (typeof __ANSWER_SHAPES__ !== 'undefined') return __ANSWER_SHAPES__;
  if (process.env.NODE_ENV === 'production') throw new Error(NO_SHAPES);
  return null;
}

// @FollowsBlueprint core-decision
export function isKeptAnswerReadable(paths: readonly string[], value: unknown): boolean {
  const shapes = readBuiltShapes();
  return shapes === null || isReadAnswerUnder(shapes, paths, value);
}

export function describeBuiltAnswers(paths: readonly string[]): DescribedAnswers {
  const shapes = readBuiltShapes();
  return shapes === null ? {} : describeAnswersUnder(shapes, paths);
}

async function fetchFromBrowser(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return await fetch(input, init);
}

function readUrl(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : String(input);
}

// @FollowsBlueprint adapter-external-service
export function checkAnswers(
  shapes: AnswerShapes,
  send: SendRequest,
  tellNewVersion: () => void,
): SendRequest {
  const reported = new Set<string>();
  const report = (refusal: AnswerOfAnotherVersionError): void => {
    tellNewVersion();
    if (reported.has(refusal.message)) return;
    reported.add(refusal.message);
    globalThis.reportError(refusal);
  };
  return async (input, init) => {
    const method = init?.method ?? READ_METHOD;
    const response = await send(input, init);
    const route = selectAnsweredRoute(shapes, method, readUrl(input));
    const shape = route === null ? undefined : shapes.routes[route];
    if (route === null || shape === undefined || !response.ok) return response;
    const readBody = response.json.bind(response);
    const readAgain = async (): Promise<unknown> => {
      if (method.toUpperCase() !== READ_METHOD) return undefined;
      const fresh = await send(input, { ...init, cache: 'reload' });
      return fresh.ok ? await fresh.json() : undefined;
    };
    const readShapedBody = async (): Promise<unknown> => {
      const body: unknown = await readBody();
      if (isShapedAs(shapes, shape, body)) return body;
      const freshBody = await readAgain();
      if (freshBody !== undefined && isShapedAs(shapes, shape, freshBody)) return freshBody;
      const refusal = new AnswerOfAnotherVersionError(route);
      report(refusal);
      throw refusal;
    };
    return Object.defineProperty(response, 'json', { value: readShapedBody });
  };
}

// @FollowsBlueprint typed-api-client
export function createApiClient<
  // eslint-disable-next-line typescript/no-explicit-any -- the constraint hc puts on its own router type
  Router extends Hono<any, any, any>,
>(base: string, { fetch: send = fetchFromBrowser, tellNewVersion, ...options }: ApiClientOptions) {
  const shapes = readBuiltShapes();
  return hc<Router>(base, {
    ...options,
    fetch: shapes === null ? send : checkAnswers(shapes, send, tellNewVersion),
  });
}
