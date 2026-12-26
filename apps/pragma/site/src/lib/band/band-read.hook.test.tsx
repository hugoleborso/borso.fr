// @vitest-environment jsdom
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { deferred } from '../queries/queries.test-utils';
import { isRecordGone } from '../missing-record.utils';
import { selectReadOutcome } from '../read-outcome.utils';
import { bandListKey } from './band-lists.core';
import { useBandRead, useBandRow } from './band-read.hook';
import { createBandClient } from './band.test-utils';

const SONGS = bandListKey('songs');
const ROWS = [{ id: 'song-1' }];

function reportFailure(): void {
  return undefined;
}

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

  function show<Read>(useRead: () => Read) {
    return renderHook(useRead, {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    }).result;
  }

  function openScreen() {
    return show(() => useBandRead(['songs', 'bars'], ROWS));
  }

  function readRow(row: object | undefined) {
    return show(() => useBandRow(['songs'], row)).current;
  }

  function readSongList() {
    return queryClient.getQueryCache().find({ queryKey: SONGS });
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
      show(() => useBandRead(['setlistEntries'], ROWS, setlistId)).current.data;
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
    expect(screen.current.error).toEqual(new Error('cut'));
  });

  it('asks nothing for a list nobody read', () => {
    openScreen();
    expect(readSongList()?.state).toMatchObject({ fetchStatus: 'idle', data: undefined });
  });

  it('gives the error of the list that failed, past one that waits', async () => {
    const refuse = () => Promise.reject(new Error('bars 500'));
    await queryClient
      .query({ queryKey: bandListKey('bars'), queryFn: refuse })
      .catch(() => undefined);
    expect(openScreen().current.error).toEqual(new Error('bars 500'));
  });

  it('marks the part a list lacks, and keeps what the list says of itself', () => {
    queryClient.setQueryDefaults(SONGS, { meta: { reportFailure } });
    queryClient.setQueryData(SONGS, { etag: null, rows: ROWS, onlyOf: ['owner-1'] });
    show(() => useBandRead(['songs'], ROWS, 'owner-2'));
    expect(readSongList()?.meta).toEqual({ reportFailure, isPartMissing: true });
  });

  it('tells a row that left its list from a list nobody read', () => {
    expect(readRow(undefined)).toMatchObject({ data: undefined, error: null });
    queryClient.setQueryData(SONGS, { etag: null, rows: ROWS });
    expect(readRow(ROWS[0])).toMatchObject({ data: ROWS[0], error: null });
    const gone = readRow(undefined);
    expect(gone.data).toBeUndefined();
    expect(isRecordGone(gone.error)).toBe(true);
  });
});
