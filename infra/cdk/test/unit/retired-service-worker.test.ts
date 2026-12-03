import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const RETIRED_SERVICE_WORKER_SOURCE = readFileSync(
  join(HERE, '..', '..', 'src', 'internal', 'retired-service-worker.code.js'),
  'utf8',
);

type Listener = (event: { waitUntil: (work: Promise<unknown>) => void }) => void;

interface WorkerScope {
  readonly calls: string[];
  readonly listeners: Map<string, Listener>;
  readonly self: unknown;
  readonly caches: unknown;
}

function buildWorkerScope(options: { readonly isSubscribed: boolean }): WorkerScope {
  const calls: string[] = [];
  const listeners = new Map<string, Listener>();
  const subscription = {
    unsubscribe: () => {
      calls.push('unsubscribe');
      return Promise.resolve(true);
    },
  };
  const self = {
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: () => calls.push('skipWaiting'),
    registration: {
      pushManager: {
        getSubscription: () => Promise.resolve(options.isSubscribed ? subscription : null),
      },
      unregister: () => {
        calls.push('unregister');
        return Promise.resolve(true);
      },
    },
    clients: {
      matchAll: () =>
        Promise.resolve([
          {
            url: 'https://pragma.borso.fr/setlists',
            navigate: (url: string) => {
              calls.push(`navigate ${url}`);
              return Promise.resolve();
            },
          },
        ]),
    },
  };
  const caches = {
    keys: () => Promise.resolve(['pragma-v4-shell']),
    delete: (key: string) => {
      calls.push(`delete ${key}`);
      return Promise.resolve(true);
    },
  };
  return { calls, listeners, self, caches };
}

async function runLifecycle(scope: WorkerScope): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the source is the worker body served verbatim to a browser, so compiling it with stand-in globals is the only way to exercise it
  new Function('self', 'caches', RETIRED_SERVICE_WORKER_SOURCE)(scope.self, scope.caches);
  const pending: Promise<unknown>[] = [];
  const event = { waitUntil: (work: Promise<unknown>) => pending.push(work) };
  scope.listeners.get('install')?.(event);
  scope.listeners.get('activate')?.(event);
  await Promise.all(pending);
}

// @FollowsBlueprint test-pure-unit
describe('the retired service worker', () => {
  it('takes over at once, drops push and caches, unregisters, then reloads its windows', async () => {
    const scope = buildWorkerScope({ isSubscribed: true });
    await runLifecycle(scope);
    expect(scope.calls).toStrictEqual([
      'skipWaiting',
      'unsubscribe',
      'delete pragma-v4-shell',
      'unregister',
      'navigate https://pragma.borso.fr/setlists',
    ]);
  });

  it('retires a worker that never subscribed to push', async () => {
    const scope = buildWorkerScope({ isSubscribed: false });
    await runLifecycle(scope);
    expect(scope.calls).not.toContain('unsubscribe');
    expect(scope.calls).toContain('unregister');
  });
});
