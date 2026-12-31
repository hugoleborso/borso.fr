// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFakeRecordDatabase,
  type FakeRecordDatabase,
} from '../fake-record-database.test-utils';
import type { EarlierChange } from './earlier-change.core';
import { buildEarlierChange } from './earlier-outbox.test-utils';
import { type FetchStub, stubFetch } from '../queries/queries.test-utils';
import { bandListKey } from './band-lists.core';
import { createBandClient, openPhone } from './band.test-utils';
import type { StorageFailure } from './change-storage.adapter';
import { handOverEarlierOutbox } from './earlier-outbox.setup';
import { FakeBandServer, MEMBER_ID } from './fake-band-server.test-utils';

type Phone = Awaited<ReturnType<typeof openPhone>>;

const RENAMED = '{ "title":"Karma" }';

function buildSongChange(key: string, over: Partial<EarlierChange> = {}): EarlierChange {
  return buildEarlierChange({
    key,
    memberId: MEMBER_ID,
    root: 'songs',
    path: '/api/songs/song-1',
    body: RENAMED,
    madeAt: Date.now() - 60_000,
    ...over,
  });
}

function pass(milliseconds: number): Promise<void> {
  return act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

// @FollowsBlueprint test-query-hook
describe('the changes the earlier version left waiting', () => {
  let server: FakeBandServer;
  let network: FetchStub;
  let phone: Phone;
  let earlier: FakeRecordDatabase;
  let bodies: string[];
  const failures: StorageFailure[] = [];

  function leaveWaiting(...changes: readonly EarlierChange[]): void {
    for (const change of changes) earlier.rows.set(change.key, change);
  }

  async function open(database = createFakeRecordDatabase('key')): Promise<void> {
    const queryClient = createBandClient();
    queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: server.songs });
    phone = await openPhone({ queryClient, database });
  }

  async function handOver(
    over: Partial<Parameters<typeof handOverEarlierOutbox>[0]> = {},
    database: FakeRecordDatabase | null = earlier,
  ) {
    vi.stubGlobal('indexedDB', database ?? undefined);
    await handOverEarlierOutbox({
      memberId: MEMBER_ID,
      changes: phone.changes,
      refusals: phone.refusals,
      report: (failure) => failures.push(failure),
      ...over,
    });
  }

  async function openWithRefusal(over: Partial<EarlierChange> = {}) {
    leaveWaiting(buildSongChange('refused', { state: 'refused', ...over }));
    await open();
    await handOver();
    expect(earlier.rows.size).toBe(0);
    expect(server.sent).toEqual([]);
    const [refusal] = phone.refusals.listOf(MEMBER_ID);
    if (refusal === undefined) throw new Error('nothing was refused');
    return refusal;
  }

  beforeEach(() => {
    localStorage.clear();
    failures.length = 0;
    bodies = [];
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    earlier = createFakeRecordDatabase('key');
    server = new FakeBandServer();
    network = stubFetch(async (request) => {
      if (request.method === 'PUT' && !server.isCut) bodies.push(await request.clone().text());
      return await server.answer(request);
    });
  });

  afterEach(async () => {
    await phone.close();
    network.restore();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('leave once each, in order, under their old key and with the body they had', async () => {
    leaveWaiting(
      buildSongChange('third', {
        sequence: 3,
        path: '/api/songs/song-2',
        body: '{"notes":"slow"}',
      }),
      buildSongChange('first', { sequence: 1 }),
      buildSongChange('second', { sequence: 2, body: '{"title":"Two"}' }),
    );
    localStorage.setItem('pragma.outbox-left.songs', '[]');
    localStorage.setItem('pragma.outbox-alerts', '[]');
    await open();
    await handOver();
    expect(earlier.rows.size).toBe(0);
    expect(Object.keys(localStorage).filter((name) => name.includes('outbox'))).toEqual([]);
    await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
    expect(server.sent.map(({ key }) => key)).toEqual(['first', 'second', 'third']);
    expect(bodies).toEqual([RENAMED, '{"title":"Two"}', '{"notes":"slow"}']);
    expect(Number(server.sent[0]?.waited)).toBeGreaterThanOrEqual(60_000);
    await vi.waitFor(() => expect(phone.listTitles()).toEqual(['Maniac', 'Two']));
  });

  it('go before a change made in the new version', async () => {
    leaveWaiting(buildSongChange('earlier'));
    server.isCut = true;
    await open();
    await handOver();
    await phone.editSong('song-1', { title: 'New' }).kept;
    server.isCut = false;
    globalThis.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(server.sent).toHaveLength(2));
    expect(server.songs[0]?.title).toBe('New');
  });

  it('are copied once when the app closed between the copy and the removal', async () => {
    leaveWaiting(buildSongChange('first'), buildSongChange('second', { sequence: 2 }));
    server.isCut = true;
    await open();
    earlier.fail({ write: new DOMException('closed', 'AbortError') });
    await handOver();
    expect(earlier.rows.size).toBe(2);
    expect(phone.database.rows.size).toBe(2);
    await phone.close();
    earlier.fail({});
    await open(phone.database);
    await handOver();
    expect(earlier.rows.size).toBe(0);
    expect(phone.database.rows.size).toBe(2);
    server.isCut = false;
    globalThis.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
    expect(server.sent.map(({ key }) => key)).toEqual(['first', 'second']);
  });

  it('do not leave again when the notes say they were answered, or overtaken by a later change', async () => {
    const answered = buildSongChange('answered');
    const overtaken = buildSongChange('overtaken', { path: '/api/songs/song-2' });
    leaveWaiting(answered, overtaken);
    localStorage.setItem('pragma.outbox-gone.songs', JSON.stringify([answered]));
    localStorage.setItem(
      'pragma.outbox-left.songs',
      JSON.stringify([{ ...overtaken, key: 'later', sequence: 2 }]),
    );
    await open();
    await handOver();
    await pass(1_000);
    expect(earlier.rows.size).toBe(0);
    expect(server.sent).toEqual([]);
    expect(phone.refusals.listOf(MEMBER_ID)).toMatchObject([{ key: 'overtaken' }]);
  });

  it('stay where they are when the new place does not keep them', async () => {
    leaveWaiting(buildSongChange('first'));
    server.isCut = true;
    await open();
    phone.database.fail({ write: new DOMException('full', 'QuotaExceededError') });
    await handOver();
    expect([...earlier.rows.keys()]).toEqual(['first']);
  });

  it('stay for another member, with the notes, and in a tab that writes nothing on the disk', async () => {
    leaveWaiting(buildSongChange('first'), buildSongChange('of-ben', { memberId: 'ben' }));
    localStorage.setItem('pragma.outbox-gone.songs', '[]');
    server.isCut = true;
    await open();
    const { changes } = phone;
    await handOver({ changes: { ...changes, canWriteOnDisk: () => false } });
    await handOver({}, null);
    expect(earlier.rows.size).toBe(2);
    await handOver();
    expect([...earlier.rows.keys()]).toEqual(['of-ben']);
    expect(localStorage.getItem('pragma.outbox-gone.songs')).toBe('[]');
  });

  it('are said to be unread when the disk does not give them', async () => {
    await open();
    earlier.fail({ read: new DOMException('broken', 'UnknownError') });
    await handOver();
    expect(failures).toMatchObject([{ kind: 'not-read', key: null }]);
  });

  it('are refused one by one, and say what they changed', async () => {
    leaveWaiting(
      buildSongChange('first'),
      buildSongChange('second', { sequence: 2, path: '/api/songs/song-2' }),
    );
    server.brokenSongs.set('song-1', 409);
    await open();
    await handOver();
    await vi.waitFor(() => expect(server.sent).toHaveLength(2));
    await vi.waitFor(() =>
      expect(phone.refusals.listOf(MEMBER_ID)).toMatchObject([
        {
          key: 'first',
          request: 'handed-over',
          status: 409,
          metadata: { things: [{ collection: 'songs', key: 'song-1', name: 'Creep' }] },
          mutations: [{ changes: { title: 'Karma' } }],
        },
      ]),
    );
  });

  it('are set aside alone after eight answers of 500', async () => {
    leaveWaiting(
      buildSongChange('first'),
      buildSongChange('second', { sequence: 2, path: '/api/songs/song-2' }),
    );
    server.brokenSongs.set('song-1', 500);
    await open();
    await handOver();
    await pass(130_000);
    expect(server.sent.filter(({ id }) => id === 'song-1')).toHaveLength(8);
    expect(server.sent.at(-1)).toMatchObject({ id: 'song-2', key: 'second' });
  });

  it('count a deletion of a row already gone as done, since it may have been sent before', async () => {
    leaveWaiting(
      buildSongChange('first', { method: 'DELETE', path: '/api/songs/song-9', body: null }),
    );
    await open();
    await handOver();
    await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
    expect(server.sent).toHaveLength(1);
    expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
  });

  describe('and already refused', () => {
    it('join the refused changes, and leave them once the same field was changed with success', async () => {
      await openWithRefusal();
      await phone.editSong('song-1', { title: 'Free' }).answered;
      expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
    });

    it.each([
      ['a new key', false],
      ['their own key when they may have been applied', true],
    ])('are sent again with %s', async (_case, canSendAgain) => {
      const refusal = await openWithRefusal({ canSendAgain });
      await phone.changes.sendAgain(refusal).answered;
      expect(server.sent).toMatchObject([{ id: 'song-1', body: { title: 'Karma' } }]);
      expect(server.sent[0]?.key === 'refused').toBe(canSendAgain);
      expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
    });

    it('stay where they are when the phone has no room for them', async () => {
      leaveWaiting(buildSongChange('refused', { state: 'refused' }));
      await open();
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
      });
      await handOver();
      expect([...earlier.rows.keys()]).toEqual(['refused']);
    });
  });
});
