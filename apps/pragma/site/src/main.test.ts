// @vitest-environment jsdom
import { READ_BATCH_PATH } from '@domain/read-batch.core';
import { dehydrate, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from './lib/fake-record-database.test-utils';
import { flushTasks, jsonResponse, stubFetch } from './lib/queries/queries.test-utils';
import {
  ADA,
  listPublicAddresses,
  stubBrowserMissingFromJsdom,
} from './one-missing-read.test-utils';

vi.mock('@borso/shared/fitted-text/fitted-text', () => ({
  keepLargeTextInItsBox: () => undefined,
}));

const TASKS_UNTIL_QUIET = 40;

async function listPaths(request: Request): Promise<readonly string[]> {
  const { pathname } = new URL(request.url);
  if (pathname !== READ_BATCH_PATH) return [pathname];
  const { reads }: { reads: readonly { path: string }[] } = await request.json();
  return reads.map(({ path }) => path);
}

async function signIn(): Promise<void> {
  const { rememberSessionMarker, rememberSessionMember } =
    await import('./lib/session-marker.adapter');
  const { bandRowsStorage } = await import('./lib/band/band-rows.adapter');
  const { PERSISTED_CACHE_KEY } = await import('./lib/recovery.adapter');
  const { authKeys } = await import('./lib/queries/auth.queries');
  rememberSessionMarker();
  rememberSessionMember(ADA);
  const client = new QueryClient();
  client.setQueryData(authKeys.session(), { authenticated: true });
  const copy = { buster: '', timestamp: Date.now(), clientState: dehydrate(client) };
  await bandRowsStorage.setItem(PERSISTED_CACHE_KEY, JSON.stringify(copy));
}

async function listAsked(
  address: string,
  prepare: () => Promise<void>,
  act: (askedSoFar: readonly string[]) => void = () => undefined,
): Promise<readonly string[]> {
  vi.resetModules();
  localStorage.clear();
  const asked: string[] = [];
  const network = stubFetch(async (request) => {
    asked.push(...(await listPaths(request)));
    return jsonResponse({}, 404);
  });
  history.replaceState(null, '', address);
  document.body.innerHTML = '<div id="root"></div>';
  await prepare();
  await import('./main');
  for (let turn = 0; turn < TASKS_UNTIL_QUIET; turn += 1) await flushTasks();
  act(asked);
  for (let turn = 0; turn < TASKS_UNTIL_QUIET; turn += 1) await flushTasks();
  network.restore();
  return asked;
}

// @FollowsBlueprint test-component-render
describe('what a page asks the API for, from the entry point the browser loads', () => {
  beforeEach(() => {
    stubBrowserMissingFromJsdom();
    vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(listPublicAddresses())(
    'is the same on the public page %s for a member as for a visitor',
    async (address) => {
      const asked = await listAsked(address, () => Promise.resolve());
      expect(await listAsked(address, signIn)).toStrictEqual(asked);
    },
  );

  it('opens the live connection on a page of the band once the phone displays it, not before', async () => {
    vi.stubGlobal('innerWidth', 0);
    const beforeDisplay: string[] = [];
    const asked = await listAsked('/app', signIn, (askedSoFar) => {
      beforeDisplay.push(...askedSoFar);
      vi.stubGlobal('innerWidth', 375);
      window.dispatchEvent(new Event('resize'));
    });
    expect(beforeDisplay).toContain('/api/sessions');
    expect(beforeDisplay).not.toContain('/api/realtime/ticket');
    expect(asked).toContain('/api/realtime/ticket');
  });
});
