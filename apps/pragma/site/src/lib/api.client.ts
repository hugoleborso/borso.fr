import type { AppRouter } from '@api/app';
import { REALTIME_CLIENT_HEADER } from '@domain/stale-scope.core';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { hc } from 'hono/client';
import { createDeviceNotes } from './device-notes.utils';
import { createListeners } from './listeners.utils';
import { readKeptRefusalKey } from './kept-refusal.store';
import { isWriteMethod } from './live-invalidation.core';
import { readBrowserOutboxStorage, runInOneTab } from './outbox.adapter';
import { announceEachWrite, createOutboxTabs } from './outbox-tabs.adapter';
import {
  isSetAsideAnswer,
  isWriteInProgress,
  type KeptChange,
  toChangeRequest,
  toRequestInit,
} from './outbox.core';
import { createOutbox } from './outbox.store';
import type { OutboxAttempt } from './outbox-attempt.utils';
import { ChangeSetAsideError } from './change-set-aside.utils';
import { NetworkDropError } from './read-batch.core';
import { createReadTransport, type ReadBatchFailure } from './read-batch.adapter';
import {
  buildEndedSessionBody,
  canAnswerEndedSession,
  isEndedSessionBody,
  UNAUTHORISED_STATUS,
} from './session-end.core';
import { readSessionMember } from './session-marker.adapter';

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

export class KeptRefusalError extends ApiError {
  readonly refusalKey: string;
  constructor(refusalKey: string, status: number, body: unknown) {
    super(status, `kept refusal ${status}`, body);
    this.refusalKey = refusalKey;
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
  outbox.releaseCallers();
}

const serverAnswers = createListeners<Response>();

export const onServerAnswer = serverAnswers.add;

async function sendToServer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await readTransport.send(input, init);
  outbox.noteServerAnswer();
  serverAnswers.emit(response);
  return response;
}

async function sendUnkept(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await sendToServer(input, init);
  } catch (error) {
    const isWriteCut = error instanceof TypeError && isWriteMethod(init?.method);
    throw isWriteCut ? new NetworkDropError(error) : error;
  }
}

async function sendKeptChange(change: KeptChange): Promise<OutboxAttempt> {
  try {
    const response = await sendToServer(`${API_BASE}${change.path}`, toRequestInit(change));
    const isSessionEnded = await isSessionEndedBy(response);
    if (isSessionEnded) {
      endSession();
      return { kind: 'session-ended' };
    }
    const isStillProcessed = isWriteInProgress(
      response.status,
      await readJsonOrNull(response.clone()),
    );
    if (isStillProcessed) return { kind: 'dropped', error: new Error('write-in-progress') };
    return { kind: 'answered', response };
  } catch (error) {
    return { kind: 'dropped', error };
  }
}

function waitInBrowser(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export const outboxTabs = createOutboxTabs();

export const outbox = createOutbox({
  storage: announceEachWrite(readBrowserOutboxStorage(), outboxTabs),
  notes: createDeviceNotes(deviceStorage),
  send: sendKeptChange,
  runExclusively: runInOneTab,
  readMemberId: readSessionMember,
  isOnline: () => navigator.onLine,
  now: () => Date.now(),
  wait: waitInBrowser,
  createKey: () => crypto.randomUUID(),
  buildSessionEndedResponse: () =>
    Response.json(buildEndedSessionBody(), { status: UNAUTHORISED_STATUS }),
});

async function sendWatchingSessionEnd(
  input: RequestInfo | URL,
  signedInit: RequestInit | undefined,
): Promise<Response> {
  const response = await sendUnkept(input, signedInit);
  const isSessionEnded = await isSessionEndedBy(response);
  if (isSessionEnded) endSession();
  return response;
}

export async function sendBandChange(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  return await sendWatchingSessionEnd(input, signWrite(init));
}

export async function fetchWatchingSessionEnd(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const signedInit = signWrite(init);
  const request = toChangeRequest(input, signedInit, API_BASE);
  const kept = request === null ? null : outbox.leave(request);
  if (kept !== null) {
    const answer = await kept;
    const isStillKept = isSetAsideAnswer(answer) || (await isSessionEndedBy(answer));
    if (isStillKept) throw new ChangeSetAsideError();
    const refusalKey = readKeptRefusalKey(answer);
    if (refusalKey !== null) {
      throw new KeptRefusalError(refusalKey, answer.status, await readJsonOrNull(answer));
    }
    return answer;
  }
  return await sendWatchingSessionEnd(input, signedInit);
}

/**
 * @Blueprint typed-api-client
 * @BlueprintName Typed API Client
 * @BlueprintUsage Use for every call a front end makes to its own API. One client per application, built from the router type.
 * @BlueprintDescription Builds the client as `hc<AppRouter>`, so route paths, parameters, request bodies and JSON responses are all read off the back end's router type and a renamed field becomes a compile error in the component that reads it. The base URL is resolved once from the build environment rather than written as a relative `/api` string, because the front end and the API sit on different origins in preview, and `credentials: 'include'` is set here so no caller has to remember the session cookie. Every answer also passes `fetchWatchingSessionEnd`, so a 401 that says the session is gone ends it once for the whole application rather than in each of the eighty places that read a response.
 */
export const api = hc<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
  fetch: fetchWatchingSessionEnd,
});

export const bandChangeApi = hc<AppRouter>(API_BASE === '' ? '/' : API_BASE, {
  init: { credentials: 'include' },
  fetch: sendBandChange,
});

export function isResponseSuccessful<TResponse extends { readonly ok: boolean }>(
  response: TResponse,
): response is Extract<TResponse, { readonly ok: true }> {
  return response.ok;
}
