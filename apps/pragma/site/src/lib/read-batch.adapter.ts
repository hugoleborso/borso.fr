import { READ_BATCH_PATH, type BatchedAnswer } from '@domain/read-batch.core';
import { DeadlineError, LONGEST_ANSWER_WAIT_MS, withinDeadline } from './band/deadline.utils';
import {
  canNextBatchLeave,
  isRefusedBatch,
  isRetryableStatus,
  keepCallers,
  mergeIdenticalReads,
  NetworkDropError,
  pairAnswersWithReads,
  readContentType,
  readEtag,
  splitForRetry,
  takeNextBatch,
  toBatchedRead,
  toCallerResponse,
  toReadBatchInit,
  toLoneReadInit,
  toLoneRead,
  toAbortError,
  type MergedRead,
  type WaitingRead,
} from './read-batch.core';

type FetchResponse = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface ReadBatchFailure {
  readonly status: number | null;
  readonly size: number;
}

export interface ReadTransportOptions {
  readonly apiBase: string;
  readonly closeGroup?: (close: () => void) => void;
  readonly waitBeforeRetry?: (retry: () => void) => void;
  readonly fetchResponse?: FetchResponse;
  readonly reportBatchFailure: (failure: ReadBatchFailure) => void;
}

export interface ReadTransport {
  readonly send: FetchResponse;
  readonly reset: () => void;
}

interface Caller {
  readonly signal: AbortSignal | null | undefined;
  readonly resolve: (response: Response) => void;
  readonly reject: (reason: unknown) => void;
  readonly hasRetried: boolean;
}

const MALFORMED_BATCH_ANSWER = 'read-batch-malformed';
const RETRY_DELAY_MS = 1000;

function fetchFromPlatform(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return globalThis.fetch(input, init);
}

async function readBodyWhileItComes(response: Response): Promise<string> {
  if (response.body === null) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const readNext = () => withinDeadline(reader.read(), LONGEST_ANSWER_WAIT_MS);
  let text = '';
  let piece = await readNext();
  while (!piece.done) {
    text += decoder.decode(piece.value, { stream: true });
    piece = await readNext();
  }
  return text + decoder.decode();
}

async function readWholeAnswer(response: Response): Promise<BatchedAnswer> {
  const etag = readEtag(response);
  return {
    status: response.status,
    contentType: readContentType(response),
    // Stryker disable next-line ConditionalExpression: equivalent mutant, toCallerResponse reads an etag left undefined and one left out alike.
    ...(etag === undefined ? {} : { etag }),
    body: await readBodyWhileItComes(response),
  };
}

function isStillWaiting(caller: Caller): boolean {
  return caller.signal?.aborted !== true;
}

function closeAtEndOfTask(close: () => void): void {
  setTimeout(close);
}

function waitRetryDelay(retry: () => void): void {
  setTimeout(retry, RETRY_DELAY_MS);
}

function answerOrRetry(
  entry: MergedRead<Caller>,
  isRetryable: boolean,
  settle: (caller: Caller) => void,
): WaitingRead<Caller>[] {
  const { retries, settling } = splitForRetry(entry, isRetryable);
  settling.forEach(settle);
  return retries;
}

// @FollowsBlueprint adapter-direct-upload
export function createReadTransport(options: ReadTransportOptions): ReadTransport {
  const {
    apiBase,
    closeGroup = closeAtEndOfTask,
    waitBeforeRetry = waitRetryDelay,
    fetchResponse = fetchFromPlatform,
    reportBatchFailure,
  } = options;
  let openGroup: WaitingRead<Caller>[] = [];
  let waiting: MergedRead<Caller>[] = [];
  let readsInFlight = 0;
  let lane: object = {};

  function retryOnce(retries: readonly WaitingRead<Caller>[]): void {
    if (retries.length === 0) return;
    const startedIn = lane;
    waitBeforeRetry(() => {
      if (startedIn !== lane) return;
      waiting = mergeIdenticalReads(waiting, retries);
      drain();
    });
  }

  async function askServer(
    path: string,
    init: RequestInit,
    noteStatus: (status: number) => void = () => undefined,
  ): Promise<BatchedAnswer> {
    const request = new AbortController();
    try {
      const response = await withinDeadline(
        fetchResponse(`${apiBase}${path}`, { ...init, signal: request.signal }),
        LONGEST_ANSWER_WAIT_MS,
      );
      noteStatus(response.status);
      return await readWholeAnswer(response);
    } catch (error) {
      request.abort(error);
      throw error;
    }
  }

  async function sendAlone(entry: MergedRead<Caller>): Promise<void> {
    try {
      const answer = await askServer(entry.read.path, toLoneReadInit(entry.read));
      retryOnce(
        answerOrRetry(entry, isRetryableStatus(answer.status), (caller) =>
          caller.resolve(toCallerResponse(answer)),
        ),
      );
    } catch (error) {
      dropBatch([entry], error);
    }
  }

  function failBatch(
    batch: readonly MergedRead<Caller>[],
    buildError: () => Error,
    isRetryable = true,
  ): void {
    retryOnce(
      batch.flatMap((entry) =>
        answerOrRetry(entry, isRetryable, (caller) => caller.reject(buildError())),
      ),
    );
  }

  function dropBatch(batch: readonly MergedRead<Caller>[], error: unknown): void {
    const hasWaitedEnough = error instanceof DeadlineError;
    failBatch(batch, () => new NetworkDropError(error), !hasWaitedEnough);
  }

  async function fetchBatch(batch: readonly MergedRead<Caller>[]): Promise<BatchedAnswer | null> {
    try {
      const init = toReadBatchInit(batch.map((entry) => entry.read));
      return await askServer(READ_BATCH_PATH, init, (status) => {
        const isRefused = isRefusedBatch(status);
        if (isRefused) reportBatchFailure({ status, size: batch.length });
      });
    } catch (error) {
      dropBatch(batch, error);
      return null;
    }
  }

  async function sendBatch(batch: readonly MergedRead<Caller>[]): Promise<void> {
    const batchAnswer = await fetchBatch(batch);
    if (batchAnswer === null) return;
    const isRefused = isRefusedBatch(batchAnswer.status);
    if (isRefused) {
      const isRetryable = isRetryableStatus(batchAnswer.status);
      retryOnce(
        batch.flatMap((entry) =>
          answerOrRetry(entry, isRetryable, (caller) =>
            caller.resolve(toCallerResponse(batchAnswer)),
          ),
        ),
      );
      return;
    }
    try {
      const pairs = pairAnswersWithReads(batch, JSON.parse(batchAnswer.body));
      if (pairs === null) throw new Error('unpaired answers');
      retryOnce(
        pairs.flatMap(([entry, answer]) =>
          answerOrRetry(entry, isRetryableStatus(answer.status), (caller) =>
            caller.resolve(toCallerResponse(answer)),
          ),
        ),
      );
    } catch (error) {
      reportBatchFailure({ status: null, size: batch.length });
      failBatch(batch, () => new Error(MALFORMED_BATCH_ANSWER, { cause: error }));
    }
  }

  function leave(batch: readonly MergedRead<Caller>[]): void {
    const startedIn = lane;
    const loneRead = toLoneRead(batch);
    readsInFlight += 1;
    const leaving = loneRead === null ? sendBatch(batch) : sendAlone(loneRead);
    void leaving.then(() => {
      if (startedIn !== lane) return;
      readsInFlight -= 1;
      drain();
    });
  }

  function drain(): void {
    waiting = keepCallers(waiting, isStillWaiting);
    const canLeave = canNextBatchLeave(readsInFlight, waiting.length);
    if (!canLeave) return;
    const { batch, rest } = takeNextBatch(waiting);
    waiting = rest;
    leave(batch);
    drain();
  }

  function closeOpenGroup(): void {
    waiting = mergeIdenticalReads(waiting, openGroup);
    openGroup = [];
    drain();
  }

  function joinOpenGroup(entry: WaitingRead<Caller>): void {
    if (openGroup.length === 0) closeGroup(closeOpenGroup);
    openGroup.push(entry);
  }

  function send(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    if (typeof input !== 'string') return fetchResponse(input, init);
    const read = toBatchedRead(input, init, apiBase);
    if (read === null) return fetchResponse(input, init);
    const signal = init?.signal;
    if (signal?.aborted === true) return Promise.reject(toAbortError(signal.reason));
    const listening = new AbortController();
    const stopListening = () => listening.abort();
    const answer = new Promise<Response>((resolve, reject) => {
      signal?.addEventListener('abort', () => reject(toAbortError(signal.reason)), {
        signal: listening.signal,
      });
      joinOpenGroup({ read, caller: { signal, resolve, reject, hasRetried: false } });
    });
    void answer.then(stopListening, stopListening);
    return answer;
  }

  function reset(): void {
    openGroup = [];
    waiting = [];
    readsInFlight = 0;
    lane = {};
  }

  return { send, reset };
}
