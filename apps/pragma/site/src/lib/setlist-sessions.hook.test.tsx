// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  stubFetch,
} from './queries/queries.test-utils';
import { sessionKeys } from './queries/sessions.queries';
import { setlistKeys } from './queries/setlists.queries';
import { useSetlistSessions } from './setlist-sessions.hook';

const CONCERT = { id: 'concert', kind: 'concert', date: '2026-12-24', venue: null };
const PRACTICE = { id: 'practice', kind: 'practice', date: '2026-12-20', venue: null };
const SESSIONS = { sessions: [CONCERT, PRACTICE] };
const SETLISTS = {
  setlists: [
    { id: 'one', name: 'One', status: 'locked', songCount: 0, sessionIds: ['concert'] },
    { id: 'two', name: 'Two', status: 'locked', songCount: 0, sessionIds: ['practice'] },
  ],
};

function readSessionsOf(setlistId: string, setlists: unknown, sessions: unknown) {
  const queryClient = createIsolatedQueryClient();
  queryClient.setQueryData(setlistKeys.list(), setlists);
  queryClient.setQueryData(sessionKeys.list(), sessions);
  const Around = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(({ id }) => useSetlistSessions(id), {
    wrapper: Around,
    initialProps: { id: setlistId },
  });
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

  it('lists the sessions of the setlist it is asked for', () => {
    const { result, rerender } = readSessionsOf('two', SETLISTS, SESSIONS);
    expect(result.current).toEqual([PRACTICE]);
    rerender({ id: 'one' });
    expect(result.current).toEqual([CONCERT]);
  });

  it.each([
    ['the setlists', undefined, SESSIONS],
    ['the sessions', SETLISTS, undefined],
  ])('knows nothing while %s are unread', (_case, setlists, sessions) => {
    expect(readSessionsOf('two', setlists, sessions).result.current).toBeUndefined();
  });

  it('lists none for a setlist that is not there', () => {
    expect(readSessionsOf('gone', SETLISTS, SESSIONS).result.current).toEqual([]);
  });
});
