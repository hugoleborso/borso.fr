import type { AppRouter } from '@api/app';
import { isKeptWrite } from '@domain/kept-write.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { REALTIME_CLIENT_HEADER } from '@domain/stale-scope.core';
import { hc } from 'hono/client';
import { createListeners } from './listeners.utils';
import { isWriteMethod } from './live-invalidation.core';
import { NetworkDropError } from './read-batch.core';
import { createReadTransport, type ReadBatchFailure } from './read-batch.adapter';
import { noteWhetherAnswered } from './server-silence.store';
import { canAnswerEndedSession, isEndedSessionBody } from './session-end.core';

const RAW_API_BASE: unknown = import.meta.env.VITE_API_BASE;
export const API_BASE: string =
  typeof RAW_API_BASE === 'string' && RAW_API_BASE.length > 0
    ? RAW_API_BASE.replace(/\/$/, '')
    : '';

export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

type SessionEndListener = () => void;

const sessionEndListeners = new Set<SessionEndListener>();

export function onSessionEnded(listener: SessionEndListener): () => void {
  sessionEndListeners.add(listener);
  return () => sessionEndListeners.delete(listener);
}

async function readJsonOrNull(response: { json: () => Promise<unknown> }): Promise<unknown> {
  const body: unknown = await response.json().catch(() => null);
  return body;
}

export async function readErrorBody(response: { json: () => Promise<unknown> }): Promise<unknown> {
  return await readJsonOrNull(response);
}

type ReadBatchFailureListener = (failure: ReadBatchFailure) => void;

const readBatchFailureListeners = new Set<ReadBatchFailureListener>();

export function onReadBatchFailed(listener: ReadBatchFailureListener): () => void {
  readBatchFailureListeners.add(listener);
  return () => readBatchFailureListeners.delete(listener);
}

export const readTransport = createReadTransport({
  apiBase: API_BASE,
  reportBatchFailure: (failure) =>
    readBatchFailureListeners.forEach((listener) => listener(failure)),
});

export const REALTIME_CLIENT_ID: string = crypto.randomUUID();

function signWrite(init: RequestInit | undefined): RequestInit | undefined {
  const isWrite = isWriteMethod(init?.method);
  if (!isWrite) return init;
  const headers = new Headers(init?.headers);
  headers.set(REALTIME_CLIENT_HEADER, REALTIME_CLIENT_ID);
  return { ...init, headers };
}

async function isSessionEndedBy(response: Response): Promise<boolean> {
  if (!canAnswerEndedSession(response.status)) return false;
  return isEndedSessionBody(await readJsonOrNull(response.clone()));
}

function endSession(): void {
  sessionEndListeners.forEach((listener) => listener());
}

const serverAnswers = createListeners<Response>();

export const onServerAnswer = serverAnswers.add;

async function sendToServer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await noteWhetherAnswered(() => readTransport.send(input, init));
  serverAnswers.emit(response);
  return response;
}

async function sendOrSayCut(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await sendToServer(input, init);
  } catch (error) {
    const isWriteCut = error instanceof TypeError && isWriteMethod(init?.method);
    throw isWriteCut ? new NetworkDropError(error) : error;
  }
}

const HEADERS_OF_A_WRITE_SENT_APART = [
  PRAGMA_REQUEST_HEADERS.idempotencyKey,
  PRAGMA_REQUEST_HEADERS.ballotToken,
  PRAGMA_REQUEST_HEADERS.registrationToken,
] as const;

const ANY_ORIGIN = 'http://pragma.invalid';

function refuseWriteNobodyKeeps(input: RequestInfo | URL, init: RequestInit | undefined): void {
  const method = init?.method ?? 'GET';
  const { pathname } = new URL(input instanceof Request ? input.url : input, ANY_ORIGIN);
  const headers = new Headers(init?.headers);
  const isSentApart = HEADERS_OF_A_WRITE_SENT_APART.some((name) => headers.has(name));
  if (isSentApart || !isKeptWrite(method, pathname)) return;
  throw new Error(`${method} ${pathname} is a kept write, so it leaves through changeBand`);
}

export async function fetchWatchingSessionEnd(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  refuseWriteNobodyKeeps(input, init);
  const response = await sendOrSayCut(input, signWrite(init));
  const isSessionEnded = await isSessionEndedBy(response);
  if (isSessionEnded) endSession();
  return response;
}

/**
 * @Blueprint typed-api-client
 * @BlueprintName Typed API Client
 * @BlueprintUsage Use for every call a front end makes to its own API. One client per application, built from the router type.
 * @BlueprintDescription Builds the client as `hc<AppRouter>`, so route paths, parameters, request bodies and JSON responses are all read off the back end's router type and a renamed field becomes a compile error in the component that reads it. The base URL is resolved once from the build environment rather than written as a relative `/api` string, because the front end and the API sit on different origins in preview, and `credentials: 'include'` is set here so no caller has to remember the session cookie. Every answer also passes `fetchWatchingSessionEnd`, so a 401 that says the session is gone ends it once for the whole application rather than in each place that reads a response. The same function throws on a write the phone must keep that carries no key, so no caller can send one around the offline queue.
 */
export const api = hc<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
  fetch: fetchWatchingSessionEnd,
});

export function isResponseSuccessful<TResponse extends { readonly ok: boolean }>(
  response: TResponse,
): response is Extract<TResponse, { readonly ok: true }> {
  return response.ok;
}
