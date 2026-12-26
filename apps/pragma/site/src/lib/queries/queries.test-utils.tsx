import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { READ_BATCH_PATH, type BatchedAnswer, type BatchedRead } from '@domain/read-batch.core';
import { readTransport } from '../api.client';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

export function createIsolatedQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export interface MountedTree {
  container: HTMLDivElement;
  root: Root;
  unmount: () => void;
}

export function mountWithClient(queryClient: QueryClient, node: ReactNode): MountedTree {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  act(() => {
    root.render(<QueryClientProvider client={queryClient}>{node}</QueryClientProvider>);
  });
  return {
    container,
    root,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

export interface FetchStub {
  restore: () => void;
  calls: Request[];
}

const STUB_BASE_URL = 'http://localhost.test';
const MICROTASK_FLUSH_TURNS = 10;

function isBatchedRead(value: unknown): value is BatchedRead {
  return (
    typeof value === 'object' && value !== null && typeof Reflect.get(value, 'path') === 'string'
  );
}

function readBatchedReads(body: unknown): readonly BatchedRead[] {
  if (typeof body !== 'object' || body === null) return [];
  const reads: unknown = Reflect.get(body, 'reads');
  const listed: readonly unknown[] = Array.isArray(reads) ? reads : [];
  return listed.filter(isBatchedRead);
}

function isReadBatchRequest(request: Request): boolean {
  return request.method === 'POST' && new URL(request.url).pathname === READ_BATCH_PATH;
}

async function answerOneRead(
  read: BatchedRead,
  calls: Request[],
  handler: (request: Request) => Promise<Response>,
): Promise<BatchedAnswer> {
  const readRequest = new Request(`${STUB_BASE_URL}${read.path}`, { headers: { ...read.headers } });
  calls.push(readRequest);
  const response = await handler(readRequest);
  const etag = response.headers.get('etag');
  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    ...(etag === null ? {} : { etag }),
    body: await response.text(),
  };
}

export function stubFetch(handler: (request: Request) => Promise<Response>): FetchStub {
  const original = globalThis.fetch;
  const calls: Request[] = [];
  globalThis.fetch = async (input, init) => {
    const absolute =
      input instanceof Request
        ? input
        : new Request(
            typeof input === 'string' && input.startsWith('/') ? `${STUB_BASE_URL}${input}` : input,
            init,
          );
    if (!isReadBatchRequest(absolute)) {
      calls.push(absolute);
      return await handler(absolute);
    }
    const reads = readBatchedReads(await absolute.json());
    const pending = reads.map(async (read) => await answerOneRead(read, calls, handler));
    return jsonResponse({ answers: await Promise.all(pending) });
  };
  return {
    restore: () => {
      globalThis.fetch = original;
      readTransport.reset();
    },
    calls,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function throwUnboundResolver(): never {
  throw new Error('deferred resolver invoked before binding');
}

export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolver: (value: T) => void = throwUnboundResolver;
  const promise = new Promise<T>((resolve) => {
    resolver = resolve;
  });
  return { promise, resolve: resolver };
}

export async function flushMicrotasks(): Promise<void> {
  await act(async () => {
    for (let turn = 0; turn < MICROTASK_FLUSH_TURNS; turn += 1) {
      await Promise.resolve();
    }
  });
}

const NEXT_TASK_DELAY_MS = 0;

export async function flushTasks(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, NEXT_TASK_DELAY_MS);
    });
  });
}

export function createMutateSlot<Dispatch>(): {
  readonly sink: (dispatch: Dispatch) => void;
  readonly read: () => Dispatch;
} {
  let captured: Dispatch | null = null;
  return {
    sink: (dispatch: Dispatch): void => {
      captured = dispatch;
    },
    read: (): Dispatch => {
      if (captured === null) {
        throw new Error('the probe component never published its mutate handle');
      }
      return captured;
    },
  };
}
