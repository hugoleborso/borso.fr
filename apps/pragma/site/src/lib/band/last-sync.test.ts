// @vitest-environment jsdom
import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type FetchStub, stubFetch } from '../queries/queries.test-utils';
import { rememberSessionMember } from '../session-marker.adapter';
import {
  isBandListReadSinceReturn,
  noteBandStillInSync,
  readBandLastSync,
  startBand,
  stopBand,
} from './band.setup';
import { useBandLastSync } from './band-status.hook';
import { bandListKey } from './band-lists.core';
import { createBandClient } from './band.test-utils';
import { FakeBandServer, MEMBER_ID } from './fake-band-server.test-utils';

const HOUR_MS = 3_600_000;

// @FollowsBlueprint test-query-hook
describe('the time of the last sync', () => {
  const server = new FakeBandServer();
  let network: FetchStub;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ now: new Date('2026-12-25T10:00:00.000Z'), shouldAdvanceTime: true });
    network = stubFetch(server.answer);
  });

  afterEach(() => {
    stopBand();
    network.restore();
    vi.useRealTimers();
  });

  it('moves on when an open live connection is lost, unless a list is out of date', async () => {
    const queryClient = createBandClient();
    const { result } = renderHook(() => useBandLastSync());
    expect(result.current).toBeNull();
    noteBandStillInSync();
    rememberSessionMember(MEMBER_ID);
    await act(async () => {
      await startBand(queryClient, MEMBER_ID);
      noteBandStillInSync();
      expect(readBandLastSync()).toBeNull();
      await vi.waitFor(() => expect(readBandLastSync()).not.toBeNull());
      await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    });
    const whenRead = result.current ?? 0;
    vi.setSystemTime(whenRead + HOUR_MS);
    act(noteBandStillInSync);
    expect(result.current).toBeGreaterThanOrEqual(whenRead + HOUR_MS);

    const [name] = BAND_COLLECTION_NAMES;
    await queryClient.invalidateQueries({ queryKey: bandListKey(name), refetchType: 'none' });
    vi.setSystemTime(whenRead + 2 * HOUR_MS);
    act(noteBandStillInSync);
    expect(result.current).toBeLessThan(whenRead + 2 * HOUR_MS);
  });

  it('counts a list as read again only by an answer that came since the network left', async () => {
    const queryClient = createBandClient();
    rememberSessionMember(MEMBER_ID);
    expect(isBandListReadSinceReturn('songs')).toBe(false);
    await startBand(queryClient, MEMBER_ID);
    await vi.waitFor(() => expect(isBandListReadSinceReturn('songs')).toBe(true));
    window.dispatchEvent(new Event('offline'));
    expect(isBandListReadSinceReturn('songs')).toBe(false);

    queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: [] });
    expect(isBandListReadSinceReturn('songs')).toBe(false);
    await queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    expect(isBandListReadSinceReturn('songs')).toBe(true);
    expect(isBandListReadSinceReturn('bars')).toBe(false);

    const stopListening = vi.spyOn(window, 'removeEventListener');
    stopBand();
    expect(stopListening.mock.calls.map(([type]) => type)).toContain('offline');
  });
});
