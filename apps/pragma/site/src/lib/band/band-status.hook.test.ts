// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type FetchStub, stubFetch } from '../queries/queries.test-utils';
import { rememberSessionMember } from '../session-marker.adapter';
import { useBandLastSync, useBandStatus, useWaitingChangesCount } from './band-status.hook';
import { readBand, startBand, stopBand } from './band.setup';
import { createBandClient } from './band.test-utils';
import { FakeBandServer, MEMBER_ID, TEST_CHANGES } from './fake-band-server.test-utils';

async function start(): Promise<void> {
  await act(() => startBand(createBandClient(), MEMBER_ID, TEST_CHANGES));
}

// @FollowsBlueprint test-query-hook
describe('what a screen follows of the band', () => {
  let server = new FakeBandServer();
  let network: FetchStub;

  beforeEach(() => {
    localStorage.clear();
    rememberSessionMember(MEMBER_ID);
    server = new FakeBandServer();
    network = stubFetch(server.answer);
  });

  afterEach(() => {
    cleanup();
    stopBand();
    network.restore();
  });

  it('follows the band as it starts and stops', async () => {
    const { result } = renderHook(useBandStatus);
    expect(result.current).toBe('stopped');
    await start();
    expect(result.current).toBe('started');
    act(stopBand);
    expect(result.current).toBe('stopped');
  });

  it('counts a change that waits at once offline, and not yet online', async () => {
    const { result, rerender } = renderHook(({ isOnline }) => useWaitingChangesCount(isOnline), {
      initialProps: { isOnline: false },
    });
    expect(result.current).toBe(0);
    await start();
    await waitFor(() => expect(readBand().collections.songs.has('song-1')).toBe(true));
    server.isCut = true;
    act(() => {
      const { changes, collections } = readBand();
      const show = (): void => void collections.songs.delete('song-1');
      const { answered } = changes.change({ request: 'deleteSong', show });
      void answered.catch(() => undefined);
    });
    expect(result.current).toBe(1);
    rerender({ isOnline: true });
    expect(result.current).toBe(0);
  });

  it('gives the time of the last sync once every list was read', async () => {
    const before = Date.now();
    const { result } = renderHook(useBandLastSync);
    expect(result.current).toBeNull();
    await start();
    await waitFor(() => expect(result.current).toBeGreaterThanOrEqual(before));
  });
});
