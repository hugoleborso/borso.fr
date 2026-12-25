// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import type { BandAlert } from './band-alert.core';
import { bandRowsStorage } from './band-rows.adapter';
import { bandListKey } from './band-lists.core';
import { createBandClient } from './band.test-utils';
import { forgetHeldLists, readHeldLists } from './held-lists.adapter';
import { watchHeldLists } from './held-lists.setup';

const ROWS = { etag: null, rows: [{ id: 'song-1' }] };
const NO_ROWS = { etag: null, rows: [] };

vi.stubGlobal('indexedDB', createFakeRecordDatabase('key'));

// @FollowsBlueprint test-query-hook
describe('the lists that held rows', () => {
  const alert = vi.fn<(alert: BandAlert) => void>();

  beforeEach(() => {
    localStorage.clear();
    alert.mockClear();
  });

  async function save(songs: object): Promise<void> {
    const queryClient = createBandClient();
    queryClient.setQueryData(bandListKey('songs'), songs);
    queryClient.setQueryData(bandListKey('tasks'), NO_ROWS);
    const stop = watchHeldLists(queryClient, alert);
    await bandRowsStorage.setItem('rows', 'saved');
    stop();
  }

  it('raise one alert when they open empty, and never a list the band emptied itself', async () => {
    await save(ROWS);
    expect(readHeldLists()).toEqual(['songs']);
    watchHeldLists(createBandClient(), alert)();
    expect(alert).toHaveBeenCalledExactlyOnceWith({ kind: 'opened-empty', collections: ['songs'] });
    watchHeldLists(createBandClient(), alert)();
    expect(alert).toHaveBeenCalledTimes(1);
    await save(ROWS);
    await save(ROWS);
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('are noted once they are on the disk, and forgotten when emptied or signed out', async () => {
    const queryClient = createBandClient();
    queryClient.setQueryData(bandListKey('songs'), ROWS);
    const stop = watchHeldLists(queryClient, alert);
    expect(readHeldLists()).toEqual([]);
    await bandRowsStorage.setItem('rows', 'saved');
    expect(readHeldLists()).toEqual(['songs']);
    queryClient.setQueryData(bandListKey('songs'), NO_ROWS);
    await bandRowsStorage.setItem('rows', 'saved');
    stop();
    expect(readHeldLists()).toEqual([]);
    await save(ROWS);
    forgetHeldLists();
    watchHeldLists(createBandClient(), alert)();
    expect(alert).not.toHaveBeenCalled();
  });
});
