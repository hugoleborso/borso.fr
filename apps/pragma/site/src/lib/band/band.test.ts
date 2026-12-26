// @vitest-environment jsdom
import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import type { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import { buildEarlierChange } from './earlier-outbox.test-utils';
import { type FetchStub, stubFetch } from '../queries/queries.test-utils';
import {
  readSessionMember,
  rememberSessionMarker,
  rememberSessionMember,
} from '../session-marker.adapter';
import {
  isBandRowLacking,
  onBandStatusChange,
  onStorageFailure,
  readBand,
  readBandStatus,
  startBand,
  startSessionBand,
  stopBand,
} from './band.setup';
import { createBandClient } from './band.test-utils';
import { FakeBandServer, MEMBER_ID, TEST_CHANGES } from './fake-band-server.test-utils';
import { bandListKey } from './band-lists.core';
import { readLastSync } from './last-sync.adapter';

// @FollowsBlueprint test-query-hook
describe('the band of the signed-in member', () => {
  let server: FakeBandServer;
  let network: FetchStub;
  let queryClient: QueryClient;
  const database = { current: createFakeRecordDatabase('key') };

  beforeEach(() => {
    localStorage.clear();
    rememberSessionMarker();
    rememberSessionMember(MEMBER_ID);
    server = new FakeBandServer();
    network = stubFetch(server.answer);
    queryClient = createBandClient();
    database.current = createFakeRecordDatabase('key');
    vi.stubGlobal('indexedDB', database.current);
  });

  afterEach(() => {
    stopBand();
    network.restore();
    vi.unstubAllGlobals();
  });

  it('is started once its waiting changes are read, and says so', async () => {
    const statuses: string[] = [];
    const stopListening = onBandStatusChange((status) => statuses.push(status));
    expect(readBandStatus()).toBe('stopped');
    expect(readBand).toThrow('the band is not started');
    const starting = startBand(queryClient, MEMBER_ID);
    expect(readBandStatus()).toBe('starting');
    expect(startBand(queryClient, MEMBER_ID)).toBe(starting);
    await starting;
    expect(readBand().memberId).toBe(MEMBER_ID);
    stopBand();
    stopBand();
    stopListening();
    expect(statuses).toEqual(['starting', 'started', 'stopped']);
  });

  it('writes a change of the first screen on the disk, and sends it once the server answers anything', async () => {
    queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: server.songs });
    server.isCut = true;
    await startBand(queryClient, MEMBER_ID, TEST_CHANGES);
    const { changes, collections } = readBand();
    await changes.change({
      request: 'editSong',
      show: () =>
        void collections.songs.update(
          'song-1',
          (draft) => void Object.assign(draft, { title: 'Karma' }),
        ),
    }).kept;
    expect(database.current.rows.size).toBe(1);
    await vi.waitFor(() => expect(queryClient.isFetching({ queryKey: ['bars'] })).toBe(0), {
      timeout: 5_000,
    });
    server.isCut = false;
    await queryClient.refetchQueries({ queryKey: bandListKey('bars') });
    await vi.waitFor(() => expect(server.sent).toHaveLength(1), { timeout: 500 });
  });

  it('takes over what the earlier version left waiting before the first screen', async () => {
    const earlier = createFakeRecordDatabase('key');
    earlier.rows.set('key-1', buildEarlierChange({ memberId: MEMBER_ID }));
    vi.stubGlobal('indexedDB', {
      open: (name: string, version: number) =>
        (name === 'pragma-outbox' ? earlier : database.current).open(name, version),
    });
    server.isCut = true;
    await startBand(queryClient, MEMBER_ID);
    expect(earlier.rows.size).toBe(0);
    expect(database.current.rows.size).toBe(1);
  });

  it('gives the next member a band of their own, without the rows of the one before', async () => {
    await startBand(queryClient, MEMBER_ID);
    await vi.waitFor(() => expect(readBand().collections.songs.size).toBe(2));
    server.isCut = true;
    const first = startBand(queryClient, 'ben');
    const second = startBand(queryClient, 'chloe');
    await Promise.all([first, second]);
    expect(readBand().memberId).toBe('chloe');
    expect(readBand().collections.songs.size).toBe(0);
  });

  it('lacks a row it never held, and never one a waiting deletion took off before the list came', async () => {
    const list = { etag: null, rows: server.songs };
    server.isCut = true;
    expect(isBandRowLacking({ collection: 'songs', key: 'song-1' })).toBe(false);
    queryClient.setQueryData(bandListKey('songs'), list);
    await startBand(queryClient, MEMBER_ID, TEST_CHANGES);
    const { changes, collections } = readBand();
    const show = (): void => void collections.songs.delete('song-1');
    await changes.change({ request: 'deleteSong', show }).kept;
    stopBand();
    await startBand(queryClient, MEMBER_ID, TEST_CHANGES);
    await vi.waitFor(async () =>
      expect(await readBand().changes.listWaitingKeys()).toHaveLength(1),
    );
    queryClient.setQueryData(bandListKey('songs'), list);

    expect(readBand().collections.songs.toArray.map(({ id }) => id)).toEqual(['song-2']);
    const lacking = ['song-1', 'song-2', 'made-since'].filter((key) =>
      isBandRowLacking({ collection: 'songs', key }),
    );
    expect(lacking).toEqual(['made-since']);
  });

  it('starts although the disk cannot be read, and says so', async () => {
    const failures: unknown[] = [];
    const stopListening = onStorageFailure((failure) => failures.push(failure));
    database.current.fail({ read: new DOMException('broken', 'UnknownError') });
    await startBand(queryClient, MEMBER_ID);
    stopListening();
    expect(readBandStatus()).toBe('started');
    expect(failures).toMatchObject([{ kind: 'not-read' }, { kind: 'not-read' }]);
  });

  it('notes the time once every list was read, and not before', async () => {
    const answers = server.answers['/api/bars'];
    delete server.answers['/api/bars'];
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await startBand(queryClient, MEMBER_ID);
    await vi.waitFor(() => {
      const read = BAND_COLLECTION_NAMES.filter(
        (name) => queryClient.getQueryData(bandListKey(name)) !== undefined,
      );
      expect(read).toHaveLength(BAND_COLLECTION_NAMES.length - 1);
    });
    expect(readLastSync(MEMBER_ID)).toBeNull();
    server.answers['/api/bars'] = answers;
    await queryClient.refetchQueries({ queryKey: bandListKey('bars') });
    expect(readLastSync(MEMBER_ID)).toBeInstanceOf(Date);
    vi.restoreAllMocks();
  });

  describe('at the opening of the app', () => {
    it('starts for the member the phone remembers', async () => {
      startSessionBand(queryClient);
      await vi.waitFor(() => expect(readBandStatus()).toBe('started'));
      expect(readBand().memberId).toBe(readSessionMember());
    });

    it('stays closed for a visitor, with no request', () => {
      localStorage.clear();
      startSessionBand(queryClient);
      expect(readBandStatus()).toBe('stopped');
      expect(network.calls).toHaveLength(0);
    });

    it('asks who the member is when the session is older than that memory', async () => {
      localStorage.clear();
      rememberSessionMarker();
      startSessionBand(queryClient);
      await vi.waitFor(() =>
        expect(queryClient.getQueryData(['me', 'profile'])).toMatchObject({ memberId: MEMBER_ID }),
      );
      expect(readBandStatus()).toBe('stopped');
    });
  });
});
