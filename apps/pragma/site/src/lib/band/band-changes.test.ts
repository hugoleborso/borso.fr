// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import { api } from '../api.client';
import type { BandChangeRequests } from './change-runner.setup';
import { type FetchStub, jsonResponse, stubFetch } from '../queries/queries.test-utils';
import { createBandClient, openPhone } from './band.test-utils';
import { FakeBandServer, MEMBER_ID, TEST_CHANGES } from './fake-band-server.test-utils';
import { bandListKey } from './band-lists.core';
import { NetworkDropError } from '../read-batch.core';
import { CATALOG_CHANGE_REQUESTS } from '../queries/catalog-change-requests.queries';
import type { TabLocks } from './change-leader.adapter';

const DAY_MS = 86_400_000;
const OPENED_AT = new Date('2026-12-25T20:00:00.000Z');

type Phone = Awaited<ReturnType<typeof openPhone>>;

const LOCK_HELD_BY_ANOTHER_TAB: TabLocks = {
  request: async (_name, options, hold) => {
    if (options.ifAvailable === true) {
      await hold(null);
      return;
    }
    await new Promise((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
    });
  },
};

const ASKED = {
  askServer: {
    written: 'songs',
    send: async ({ input, options }) =>
      await api.api.songs[':id'].$put(
        { param: { id: 'asked' }, json: { ...Object(input) } },
        options,
      ),
  },
} satisfies BandChangeRequests;

const HELD_CHANGE = {
  askForever: { written: 'songs', send: () => new Promise<never>(() => undefined) },
} satisfies BandChangeRequests;

function listTries(network: FetchStub): readonly Request[] {
  return network.calls.filter(({ method }) => method !== 'GET');
}

function pass(milliseconds: number): Promise<void> {
  return act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

// @FollowsBlueprint test-query-hook
describe('the changes of the band', () => {
  let server: FakeBandServer;
  let network: FetchStub;
  let phone: Phone;

  async function open(settings?: Parameters<typeof openPhone>[0]): Promise<Phone> {
    phone = await openPhone(settings);
    await vi.waitFor(() => expect(phone.opened.collections.songs.isReady()).toBe(true));
    return phone;
  }

  async function reopen(settings: Parameters<typeof openPhone>[0] = {}): Promise<Phone> {
    const { database, queryClient } = phone;
    const kept = queryClient.getQueryData(bandListKey('songs'));
    await phone.close();
    const next = createBandClient();
    next.setQueryData(bandListKey('songs'), kept);
    return await open({ database, queryClient: next, ...settings });
  }

  function holdAnswers() {
    let isHolding = true;
    const answers: { readonly method: string; readonly release: () => void }[] = [];
    network.restore();
    network = stubFetch(async (request) => {
      const answer = await server.answer(request);
      const isHeld = isHolding && new URL(request.url).pathname.startsWith('/api/songs');
      if (isHeld) {
        await new Promise<void>((release) => answers.push({ method: request.method, release }));
      }
      return answer;
    });
    const release = async (method: string): Promise<void> => {
      const released = answers.filter((answer) => answer.method === method);
      for (const answer of released) answer.release();
      answers.splice(0, answers.length, ...answers.filter((answer) => !released.includes(answer)));
      await pass(20);
    };
    return {
      release,
      waiting: () => answers.map(({ method }) => method),
      releaseAll: () => {
        isHolding = false;
        for (const answer of answers.splice(0)) answer.release();
      },
    };
  }

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ now: OPENED_AT, shouldAdvanceTime: true });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    server = new FakeBandServer();
    network = stubFetch(server.answer);
  });

  afterEach(async () => {
    await phone.close();
    network.restore();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('sends only the fields that changed, once, with the key and the wait', async () => {
    await open();
    const { answered } = phone.editSong('song-1', { title: 'Karma', notes: '' });
    expect(phone.listTitles()).toEqual(['Karma', 'Maniac']);
    await expect(answered).resolves.toMatchObject({ song: { title: 'Karma' } });
    expect(server.sent).toEqual([
      {
        method: 'PUT',
        id: 'song-1',
        body: { title: 'Karma' },
        key: expect.stringMatching(/^[\da-f-]{36}$/),
        tries: '1',
        waited: expect.stringMatching(/^\d+$/),
      },
    ]);
    expect(phone.database.rows.size).toBe(0);
    expect(phone.listTitles()).toEqual(['Karma', 'Maniac']);
  });

  it('makes the reads of a changed list that are kept outside the lists read again', async () => {
    await open();
    phone.queryClient.setQueryData(['songs', 'near'], []);
    phone.queryClient.setQueryData(['bars', 'near'], []);
    await phone.editSong('song-1', { title: 'Karma' }).answered;
    await vi.waitFor(() =>
      expect(phone.queryClient.getQueryState(['songs', 'near'])?.isInvalidated).toBe(true),
    );
    expect(phone.queryClient.getQueryState(['bars', 'near'])?.isInvalidated).toBe(false);
  });

  it('sends nothing for a form saved with nothing changed', async () => {
    await open();
    await expect(phone.editSong('song-1', { title: 'Creep' }).answered).resolves.toBeNull();
    expect(server.sent).toEqual([]);
  });

  it('finds a change made on the first render on the disk', async () => {
    server.isCut = true;
    phone = await openPhone();
    phone.queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: server.songs });
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    expect(phone.database.rows.size).toBe(1);
  });

  it('shows the changes made with no network after a restart, and sends each once in order when it returns', async () => {
    await open();
    server.isCut = true;
    phone.editSong('song-1', { title: 'One' });
    phone.editSong('song-1', { title: 'Two' });
    await phone.editSong('song-2', { notes: 'slow' }).kept;
    await reopen();
    expect(phone.listTitles()).toEqual(['Maniac', 'Two']);
    server.isCut = false;
    await pass(100);
    globalThis.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
    expect(server.sent.map(({ id, body }) => [id, body])).toEqual([
      ['song-1', { title: 'One' }],
      ['song-1', { title: 'Two' }],
      ['song-2', { notes: 'slow' }],
    ]);
    expect(new Set(server.sent.map(({ key }) => key)).size).toBe(3);
    await pass(1_000);
    expect(phone.listTitles()).toEqual(['Maniac', 'Two']);
  });

  it('draws with no source track a song changed before songs had them, after a restart', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'One' }).kept;
    await reopen();
    expect(phone.opened.collections.songs.get('song-1')).toMatchObject({
      title: 'One',
      sourceTracks: [],
    });
  });

  it('draws with no source track a song refused before songs had them, when it is sent again', async () => {
    await open();
    const created = { id: 'song-3', title: 'Zombie', notes: '' };
    const refusal = {
      key: 'refused-1',
      memberId: MEMBER_ID,
      request: 'editSong',
      metadata: {
        memberId: MEMBER_ID,
        madeAt: OPENED_AT.getTime(),
        serverErrors: 0,
        tries: 1,
        isOverdueReported: false,
        things: [],
      },
      mutations: [
        {
          collection: 'songs' as const,
          type: 'insert' as const,
          key: 'song-3',
          original: {},
          modified: created,
          changes: created,
        },
      ],
      status: 409,
      body: null,
      refusedAt: OPENED_AT.getTime(),
    };
    phone.changes.sendAgain(refusal).answered.catch(() => undefined);
    expect(phone.opened.collections.songs.get('song-3')).toMatchObject({
      title: 'Zombie',
      sourceTracks: [],
    });
  });

  it('leaves as soon as the server answers anything after a cut', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    await pass(40_000);
    server.isCut = false;
    phone.changes.noteServerAnswer();
    await vi.waitFor(() => expect(server.sent).toHaveLength(1), { timeout: 500 });
  });

  it('does not send without a pause while the server answers the reads and the write is cut', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    await pass(100);
    const triesBefore = listTries(network).length;
    for (let answer = 0; answer < 50; answer += 1) {
      phone.changes.noteServerAnswer();
      await pass(10);
    }
    expect(listTries(network).length - triesBefore).toBe(1);
  });

  it('sets a change aside after eight answers of 500 in about two minutes, however many cuts came before, and the next one leaves', async () => {
    await open();
    server.isCut = true;
    const refused = phone
      .editSong('song-1', { title: 'Broken' })
      .answered.catch((error: unknown) => error);
    const behind = phone.editSong('song-2', { title: 'Behind' }).answered;
    for (let cut = 0; cut < 10; cut += 1) {
      await pass(100);
      globalThis.dispatchEvent(new Event('online'));
    }
    await pass(100);
    server.isCut = false;
    server.brokenSongs.set('song-1', 500);
    const startedAt = Date.now();
    globalThis.dispatchEvent(new Event('online'));
    await pass(120_000);
    expect(server.sent.filter(({ id }) => id === 'song-1')).toHaveLength(7);
    await pass(15_000);
    expect(await refused).toMatchObject({ status: 500, isSetAside: true });
    await behind;
    expect(Date.now() - startedAt).toBeLessThan(136_000);
    expect(server.sent.filter(({ id }) => id === 'song-1')).toHaveLength(8);
    expect(phone.listTitles()).toEqual(['Behind', 'Creep']);
    expect(phone.refusals.listOf(MEMBER_ID)).toMatchObject([
      {
        request: 'editSong',
        status: 500,
        mutations: [{ collection: 'songs', key: 'song-1', changes: { title: 'Broken' } }],
        metadata: { things: [{ collection: 'songs', key: 'song-1', name: 'Creep' }] },
      },
    ]);
  });

  it('counts the answers of 500 across a restart', async () => {
    await open();
    server.brokenSongs.set('song-1', 500);
    void phone.editSong('song-1', { title: 'Broken' }).kept;
    await pass(3_500);
    expect(server.sent).toHaveLength(3);
    await reopen();
    await pass(130_000);
    expect(server.sent).toHaveLength(8);
    expect(phone.refusals.listOf(MEMBER_ID)).toHaveLength(1);
  });

  it('writes a refused change aside, takes it off the screen and lets the next one leave', async () => {
    await open();
    server.brokenSongs.set('song-1', 409);
    const refused = phone.editSong('song-1', { title: 'Taken' }).answered;
    const next = phone.editSong('song-2', { title: 'Next' }).answered;
    await expect(refused).rejects.toMatchObject({
      status: 409,
      body: { error: 'broken' },
      isSetAside: false,
    });
    await next;
    expect(phone.listTitles()).toEqual(['Creep', 'Next']);
    expect(phone.refusals.listOf(MEMBER_ID)).toHaveLength(1);
  });

  it('forgets a refusal once the same field was changed with success', async () => {
    await open();
    server.brokenSongs.set('song-1', 409);
    await expect(phone.editSong('song-1', { title: 'Taken' }).answered).rejects.toThrow();
    server.brokenSongs.clear();
    await phone.editSong('song-1', { title: 'Free' }).answered;
    expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
  });

  it('sends a song created before songs had source tracks again with the body of its first send', async () => {
    await open({ requests: { createSong: CATALOG_CHANGE_REQUESTS.createSong } });
    const created = { id: 'song-3', title: 'Zombie', notes: '', defaultLineup: {} };
    const { songs } = phone.opened.collections;
    server.brokenSongs.set('songs', 500);
    phone.changes
      .change({ request: 'createSong', show: () => void songs.insert(Object(created)) })
      .answered.catch(() => undefined);
    await pass(130_000);
    const [refusal] = phone.refusals.listOf(MEMBER_ID);
    if (refusal === undefined) throw new Error('nothing was refused');
    const [first] = server.sent;
    const triesBefore = server.sent.length;
    server.brokenSongs.clear();
    phone.changes.sendAgain(refusal).answered.catch(() => undefined);
    expect(songs.get('song-3')).toMatchObject({ title: 'Zombie', sourceTracks: [] });
    await vi.waitFor(() => expect(server.sent.length).toBeGreaterThan(triesBefore));
    expect(server.sent.at(-1)?.key).toBe(first?.key);
    expect(JSON.stringify(server.sent.at(-1)?.body)).toBe(JSON.stringify(first?.body));
    expect(JSON.stringify(first?.body)).toBe(JSON.stringify(created));
  });

  it.each([
    [409, 'a new key', false],
    [500, 'the same key, since it may have been applied', true],
  ])('sends a change refused with %i again with %s', async (status, _case, isSameKey) => {
    await open();
    server.brokenSongs.set('song-1', status);
    phone.editSong('song-1', { title: 'Karma' }).answered.catch(() => undefined);
    await pass(130_000);
    const [refusal] = phone.refusals.listOf(MEMBER_ID);
    if (refusal === undefined) throw new Error('nothing was refused');
    server.brokenSongs.clear();
    await phone.changes.sendAgain(refusal).answered;
    expect(server.sent.at(-1)?.key === refusal.key).toBe(isSameKey);
    expect(phone.listTitles()).toEqual(['Karma', 'Maniac']);
    expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
  });

  it('keeps a change that shows no row over a restart, and sends it once with what it asks', async () => {
    await open({ requests: ASKED });
    server.isCut = true;
    const { kept } = phone.changes.change({
      request: 'askServer',
      show: null,
      about: { collection: 'songs', key: 'song-1' },
      input: { question: 'who' },
    });
    expect(await kept).toBe(true);
    await reopen({ requests: ASKED });
    server.isCut = false;
    globalThis.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
    expect(server.sent.map(({ id, body }) => [id, body])).toEqual([['asked', { question: 'who' }]]);
  });

  it('names the row a refused change is about, and sends that change again', async () => {
    await open({ requests: ASKED });
    server.brokenSongs.set('asked', 409);
    const about = { collection: 'songs', key: 'song-1' } as const;
    const { answered } = phone.changes.change({ request: 'askServer', show: null, about });
    await expect(answered).rejects.toMatchObject({ status: 409 });
    const [refusal] = phone.refusals.listOf(MEMBER_ID);
    if (refusal === undefined) throw new Error('nothing was refused');
    expect(refusal).toMatchObject({
      mutations: [],
      metadata: { things: [{ ...about, name: 'Creep' }] },
    });
    server.brokenSongs.set('asked', 200);
    await phone.changes.sendAgain(refusal).answered;
    expect(server.sent).toHaveLength(2);
    expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
  });

  it.each([
    ['edits the row', 'during a read'],
    ['deletes the row', 'during a read'],
    ['edits the row', 'after a read'],
    ['deletes the row', 'after a read'],
    ['edits the row', 'during the first read'],
    ['deletes the row', 'during the first read'],
  ])(
    'shows what the server holds when another member %s and the answer to the change comes %s',
    async (other, moment) => {
      await open();
      const held = holdAnswers();
      const { answered } = phone.editSong('song-1', { title: 'Karma' });
      await vi.waitFor(() => expect(held.waiting()).toEqual(['PUT']));
      server.songs = server.songs.flatMap((song) => {
        if (song.id !== 'song-1') return [song];
        return other === 'edits the row' ? [{ ...song, notes: 'slow' }] : [];
      });
      const songs = { queryKey: bandListKey('songs') };
      const isFirstRead = moment === 'during the first read';
      if (isFirstRead) act(() => void phone.queryClient.resetQueries(songs));
      else void phone.queryClient.invalidateQueries(songs);
      await vi.waitFor(() => expect(held.waiting()).toEqual(['PUT', 'GET']));
      const isReadBefore = moment === 'after a read';
      if (isReadBefore) await held.release('GET');
      await held.release('PUT');
      await answered;
      held.releaseAll();
      await pass(100);
      expect(phone.opened.collections.songs.toArray).toMatchObject(server.songs);

      await phone.queryClient.invalidateQueries(songs);
      expect(phone.opened.collections.songs.toArray).toMatchObject(server.songs);
    },
  );

  it('never brings back a deleted row while the next change made with no network leaves', async () => {
    await open();
    server.isCut = true;
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    globalThis.dispatchEvent(new Event('offline'));
    await phone.deleteSong('song-1').kept;
    const { kept, answered } = phone.editSong('song-2', { title: 'Next' });
    await kept;
    await pass(1_000);
    const held = holdAnswers();
    server.isCut = false;
    online.mockReturnValue(true);
    globalThis.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(held.waiting()).toContain('DELETE'));
    void phone.queryClient.invalidateQueries({ queryKey: bandListKey('songs') });
    await vi.waitFor(() => expect(held.waiting()).toContain('GET'));
    await held.release('GET');
    await held.release('DELETE');
    await vi.waitFor(() => expect(held.waiting()).toContain('PUT'));
    expect(phone.listTitles()).toEqual(['Next']);
    held.releaseAll();
    await answered;
    await pass(100);
    expect(phone.listTitles()).toEqual(['Next']);
  });

  it('removes a deleted row, and brings it back when the deletion is refused', async () => {
    await open();
    await phone.deleteSong('song-2').answered;
    expect(phone.listTitles()).toEqual(['Creep']);
    server.brokenSongs.set('song-1', 409);
    await expect(phone.deleteSong('song-1').answered).rejects.toThrow();
    expect(phone.listTitles()).toEqual(['Creep']);
  });

  it('does not send a change older than fourteen days, and shows it as refused', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'Old' }).kept;
    await phone.queryClient.cancelQueries();
    vi.setSystemTime(OPENED_AT.getTime() + 14 * DAY_MS + 60_000);
    server.isCut = false;
    await reopen();
    await vi.waitFor(() => expect(phone.refusals.listOf(MEMBER_ID)).toHaveLength(1));
    await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
    expect(server.sent).toEqual([]);
  });

  it('keeps a change while its member is signed out', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    server.isCut = false;
    await reopen({ readMemberId: () => null });
    await pass(10_000);
    expect(server.sent).toEqual([]);
    expect(phone.database.rows.size).toBe(1);
  });

  it('keeps a change when the session turns out to be over', async () => {
    await open();
    network.restore();
    network = stubFetch(() =>
      Promise.resolve(jsonResponse({ error: 'session-invalid', reason: 'expired' }, 401)),
    );
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    await pass(2_000);
    expect(phone.database.rows.size).toBe(1);
    expect(phone.refusals.listOf(MEMBER_ID)).toEqual([]);
  });

  it('writes aside a change whose request this version no longer knows, instead of losing it', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    server.isCut = false;
    await reopen({ requests: {} });
    await vi.waitFor(() =>
      expect(phone.refusals.listOf(MEMBER_ID)).toMatchObject([{ request: 'editSong' }]),
    );
  });

  it('says that the disk did not keep a change, and still sends it', async () => {
    const database = createFakeRecordDatabase('key');
    await open({ database });
    database.fail({ write: new DOMException('full', 'QuotaExceededError') });
    await phone.editSong('song-1', { title: 'Karma' }).answered;
    expect(server.sent).toHaveLength(1);
    expect(phone.failures[0]).toMatchObject({ kind: 'not-kept' });
  });

  it('waits in memory in a tab that does not lead, then leaves once in order', async () => {
    await open({ locks: LOCK_HELD_BY_ANOTHER_TAB });
    server.isCut = true;
    const first = phone.editSong('song-1', { title: 'One' }).answered;
    const second = phone.editSong('song-1', { title: 'Two' }).answered;
    await pass(5_000);
    expect(phone.listTitles()).toEqual(['Maniac', 'Two']);
    expect(phone.database.rows.size).toBe(0);
    server.isCut = false;
    await pass(60_000);
    await Promise.all([first, second]);
    expect(server.sent.map(({ body }) => body)).toEqual([{ title: 'One' }, { title: 'Two' }]);
  });
  it('counts what waits, at once offline and after two seconds online, until it has left', async () => {
    await open();
    const news = vi.fn();
    phone.changes.onWaitingChange(news);
    server.isCut = true;
    await phone.editSong('song-1', { title: 'Karma' }).kept;
    expect(phone.changes.countWaiting(false)).toBe(1);
    expect(phone.changes.countWaiting(true)).toBe(0);
    news.mockClear();
    await pass(2_100);
    expect(news).toHaveBeenCalled();
    expect(phone.changes.countWaiting(true)).toBe(1);
    await reopen();
    expect(phone.changes.countWaiting(true)).toBe(1);
    server.isCut = false;
    await pass(20_000);
    expect(server.sent).toHaveLength(1);
    expect(phone.changes.countWaiting(false)).toBe(0);
  });

  it('counts in a tab that does not lead its own changes and those another tab wrote on the disk', async () => {
    server.isCut = true;
    const leading = await openPhone();
    leading.queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: server.songs });
    await leading.editSong('song-1', { title: 'One' }).kept;
    phone = await openPhone({ database: leading.database, locks: LOCK_HELD_BY_ANOTHER_TAB });
    expect(phone.changes.countWaiting(false)).toBe(1);
    phone.queryClient.setQueryData(bandListKey('songs'), { etag: null, rows: server.songs });
    phone.editSong('song-2', { title: 'Two' });
    expect(phone.changes.countWaiting(false)).toBe(2);
    await leading.editSong('song-1', { title: 'Three' }).kept;
    await vi.waitFor(() => expect(phone.changes.countWaiting(false)).toBe(3));
    await leading.close();
  });

  it('says when the changes waiting now have left, whatever is made after them', async () => {
    await open({ requests: { ...TEST_CHANGES, ...HELD_CHANGE } });
    await phone.changes.whenWaitingLeft();
    phone.editSong('song-1', { title: 'One' });
    const left = phone.changes.whenWaitingLeft();
    phone.changes.change({
      request: 'askForever',
      show: null,
      about: { collection: 'songs', key: 'song-2' },
    });
    await left;
    expect(server.sent.map(({ body }) => body)).toEqual([{ title: 'One' }]);
    expect(phone.changes.countWaiting(false)).toBe(1);
  });

  it('waits for the changes kept before a restart too', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'One' }).kept;
    server.isCut = false;
    await reopen();
    await phone.changes.whenWaitingLeft();
    expect(server.sent.map(({ body }) => body)).toEqual([{ title: 'One' }]);
  });

  it('tries at once after a cut, and says it when the network still cuts', async () => {
    await open();
    server.isCut = true;
    await phone.editSong('song-1', { title: 'One' }).kept;
    await pass(60_000);
    const stillCut = phone.changes.whenWaitingLeft().catch((error: unknown) => error);
    await pass(100);
    expect(await stillCut).toBeInstanceOf(NetworkDropError);
    server.isCut = false;
    const left = phone.changes.whenWaitingLeft();
    await pass(100);
    await left;
    expect(server.sent.map(({ body }) => body)).toEqual([{ title: 'One' }]);
  });

  it('keeps waiting through the answers of 500, until the change is set aside', async () => {
    await open();
    server.brokenSongs.set('song-1', 500);
    phone.editSong('song-1', { title: 'Broken' }).answered.catch(() => undefined);
    const whenLeft = vi.fn();
    const left = phone.changes.whenWaitingLeft().then(whenLeft);
    await pass(100_000);
    expect(whenLeft).not.toHaveBeenCalled();
    await pass(35_000);
    await left;
    expect(phone.refusals.listOf(MEMBER_ID)).toHaveLength(1);
  });

  it('waits and hears of a cut in a tab that does not lead', async () => {
    await open({ locks: LOCK_HELD_BY_ANOTHER_TAB });
    phone.editSong('song-1', { title: 'One' });
    await phone.changes.whenWaitingLeft();
    expect(server.sent.map(({ body }) => body)).toEqual([{ title: 'One' }]);
    server.isCut = true;
    void phone.editSong('song-1', { title: 'Two' });
    await expect(phone.changes.whenWaitingLeft()).rejects.toBeInstanceOf(NetworkDropError);
  });

  it('reports a change this version cannot read, and does not count it', async () => {
    const database = createFakeRecordDatabase('key');
    const text = JSON.stringify({
      id: '1',
      metadata: { madeAt: 1 },
      mutations: [{ collectionId: 'tunes' }],
    });
    database.rows.set('tx:1', { key: 'tx:1', memberId: MEMBER_ID, sequence: 1, text });
    await open({ database });
    expect(phone.changes.countWaiting(false)).toBe(0);
    expect(phone.failures).toMatchObject([{ kind: 'not-read', key: 'tx:1' }]);
    expect(database.rows.size).toBe(1);
  });

  describe('raise an alert', () => {
    it('for a change set aside, and none for a cut that lost nothing', async () => {
      await open();
      server.isCut = true;
      const saved = phone.editSong('song-2', { title: 'Saved' }).answered;
      await pass(5_000);
      server.isCut = false;
      server.brokenSongs.set('song-1', 500);
      phone.editSong('song-1', { title: 'Broken' }).answered.catch(() => undefined);
      globalThis.dispatchEvent(new Event('online'));
      await saved;
      expect(phone.alerts).toEqual([]);
      await pass(130_000);
      expect(phone.alerts).toEqual([{ kind: 'set-aside', request: 'editSong', status: 500 }]);
    });

    it('for a change refused after a restart, and none for one refused under the eyes of the member', async () => {
      await open();
      server.brokenSongs.set('song-1', 409);
      await expect(phone.editSong('song-1', { title: 'Taken' }).answered).rejects.toThrow();
      expect(phone.alerts).toEqual([]);
      server.isCut = true;
      await phone.editSong('song-1', { title: 'Taken' }).kept;
      server.isCut = false;
      await reopen();
      await vi.waitFor(() =>
        expect(phone.alerts).toEqual([
          { kind: 'refused-after-restart', request: 'editSong', status: 409 },
        ]),
      );
    });

    it('once for a change that waits for more than a day, across a restart', async () => {
      await open();
      server.isCut = true;
      await phone.editSong('song-1', { title: 'Karma' }).kept;
      await phone.queryClient.cancelQueries();
      vi.setSystemTime(OPENED_AT.getTime() + DAY_MS + 60_000);
      await reopen();
      const overdue = { kind: 'overdue', request: 'editSong' };
      await vi.waitFor(() => expect(phone.alerts).toEqual([overdue]));
      await pass(10_000);
      expect(phone.alerts).toEqual([overdue]);
      server.isCut = false;
      await reopen();
      await vi.waitFor(() => expect(phone.database.rows.size).toBe(0));
      expect(phone.alerts).toEqual([]);
    });
  });
});
