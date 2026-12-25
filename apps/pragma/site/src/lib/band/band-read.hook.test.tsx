// @vitest-environment jsdom
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { deferred } from '../queries/queries.test-utils';
import { selectReadOutcome } from '../read-outcome.utils';
import { bandListKey } from './band-lists.core';
import { useBandRead } from './band-read.hook';
import { createBandClient } from './band.test-utils';

const SONGS = bandListKey('songs');
const ROWS = [{ id: 'song-1' }];

// @FollowsBlueprint test-query-hook
describe('useBandRead', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createBandClient();
  });
  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  function openScreen() {
    return renderHook(() => useBandRead(['songs', 'bars'], ROWS), {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    }).result;
  }

  it('gives the rows only once every list they come from was read', async () => {
    queryClient.setQueryData(bandListKey('bars'), { etag: null, rows: [] });
    const screen = openScreen();
    expect(screen.current.data).toBeUndefined();
    await act(async () => {
      queryClient.setQueryData(SONGS, { etag: null, rows: ROWS });
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(screen.current).toEqual({
        data: ROWS,
        isLoading: false,
        errorUpdateCount: 0,
        error: null,
      });
    });
  });

  it('gives the rows of a list known in part only for the owner it is known for', () => {
    queryClient.setQueryData(bandListKey('setlistEntries'), {
      etag: null,
      rows: ROWS,
      onlyOf: ['set-1'],
    });
    const read = (setlistId: string) =>
      renderHook(() => useBandRead(['setlistEntries'], ROWS, setlistId), {
        wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      }).result.current.data;
    expect(read('set-1')).toEqual(ROWS);
    expect(read('set-2')).toBeUndefined();
  });

  it('tells a first try from a list that could not be read, without a request of its own', async () => {
    queryClient.setQueryData(bandListKey('bars'), { etag: null, rows: [] });
    const song = deferred<Error>();
    const reading = queryClient
      .query({
        queryKey: SONGS,
        queryFn: async () => {
          throw await song.promise;
        },
      })
      .catch(() => undefined);
    const screen = openScreen();
    expect(selectReadOutcome([screen.current])).toBe('loading');
    await act(async () => {
      song.resolve(new Error('cut'));
      await reading;
    });
    await waitFor(() => expect(selectReadOutcome([screen.current])).toBe('unread'));
    expect(screen.current.errorUpdateCount).toBe(1);
  });
});
