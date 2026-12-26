// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BandProvider } from './band/band-provider.test-utils';
import { seedBandList, whenBandStarted } from './band/band-start.test-utils';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  stubFetch,
} from './queries/queries.test-utils';
import { useSetlistSessions } from './setlist-sessions.hook';

const CONCERT = { id: 'concert', kind: 'concert', date: '2026-12-24', venue: null };
const PRACTICE = { id: 'practice', kind: 'practice', date: '2026-12-20', venue: null };
const SESSIONS = [CONCERT, PRACTICE];
const SETLISTS = [
  { id: 'one', name: 'One', status: 'locked', songCount: 0, sessionIds: ['concert'] },
  { id: 'two', name: 'Two', status: 'locked', songCount: 0, sessionIds: ['practice'] },
];

async function readSessionsOf(
  setlistId: string,
  setlists: readonly object[] | undefined,
  sessions: readonly object[] | undefined,
) {
  const queryClient = createIsolatedQueryClient();
  if (setlists !== undefined) seedBandList(queryClient, 'setlists', setlists);
  if (sessions !== undefined) seedBandList(queryClient, 'sessions', sessions);
  const Around = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <BandProvider client={queryClient}>{children}</BandProvider>
  );
  const view = renderHook(({ id }) => useSetlistSessions(id), {
    wrapper: Around,
    initialProps: { id: setlistId },
  });
  await whenBandStarted();
  return view;
}

// @FollowsBlueprint test-query-hook
describe('useSetlistSessions', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch(() => deferred<Response>().promise);
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('lists the sessions of the setlist it is asked for', async () => {
    const { result, rerender } = await readSessionsOf('two', SETLISTS, SESSIONS);
    expect(result.current).toMatchObject([PRACTICE]);
    rerender({ id: 'one' });
    expect(result.current).toMatchObject([CONCERT]);
  });

  it.each([
    ['the setlists', undefined, SESSIONS],
    ['the sessions', SETLISTS, undefined],
  ])('knows nothing while %s are unread', async (_case, setlists, sessions) => {
    expect((await readSessionsOf('two', setlists, sessions)).result.current).toBeUndefined();
  });

  it('lists none for a setlist that is not there', async () => {
    expect((await readSessionsOf('gone', SETLISTS, SESSIONS)).result.current).toEqual([]);
  });
});
