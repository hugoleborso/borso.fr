// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type FetchStub, stubFetch } from '../queries/queries.test-utils';
import {
  readSessionMember,
  rememberSessionMarker,
  rememberSessionMember,
} from '../session-marker.adapter';
import {
  dismissBandRefusal,
  noteBandRefusalShown,
  readBand,
  sendBandRefusalAgain,
  startBand,
  stopBand,
} from './band.setup';
import { createBandClient } from './band.test-utils';
import { bandListKey } from './band-lists.core';
import { FakeBandServer, MEMBER_ID, TEST_CHANGES } from './fake-band-server.test-utils';
import { readBandRefusals } from './told-refusals.store';

async function rename(id: string, title: string): Promise<void> {
  const { changes, collections } = readBand();
  const show = (): void =>
    void collections.songs.update(id, (draft) => void Object.assign(draft, { title }));
  await changes.change({ request: 'editSong', show }).answered.catch(() => undefined);
}

// @FollowsBlueprint test-query-hook
describe('the refusals told to the member', () => {
  let server: FakeBandServer;
  let network: FetchStub;
  let queryClient = createBandClient();

  async function reopen(): Promise<void> {
    stopBand();
    queryClient = createBandClient();
    await startBand(queryClient, MEMBER_ID, TEST_CHANGES);
    await vi.waitFor(() => expect(readBand().collections.songs.isReady()).toBe(true));
  }

  beforeEach(async () => {
    localStorage.clear();
    rememberSessionMarker();
    rememberSessionMember(MEMBER_ID);
    server = new FakeBandServer();
    network = stubFetch(server.answer);
    await reopen();
  });

  afterEach(() => {
    stopBand();
    network.restore();
  });

  it('name a song somebody else deleted, once: on the screen until closed, and gone at the next opening', async () => {
    server.songs = server.songs.filter(({ id }) => id !== 'song-1');
    await rename('song-1', 'Karma');
    await vi.waitFor(() =>
      expect(readBandRefusals()).toMatchObject([
        { root: 'songs', deleted: { name: 'Creep' }, typedTexts: ['Karma'] },
      ]),
    );
    const [{ key } = { key: '' }] = readBandRefusals();
    noteBandRefusalShown(key);
    noteBandRefusalShown(key);
    expect(readBand().refusals.listOf(MEMBER_ID)).toEqual([]);
    expect(readBandRefusals()).toMatchObject([{ key, deleted: { name: 'Creep' } }]);
    dismissBandRefusal(key);
    expect(readBandRefusals()).toEqual([]);
  });

  it('wait for the next opening when nobody saw them, and only then', async () => {
    server.songs = server.songs.filter(({ id }) => id !== 'song-1');
    await rename('song-1', 'Karma');
    await vi.waitFor(() => expect(readBandRefusals()[0]?.deleted).toEqual({ name: 'Creep' }));
    await reopen();
    expect(readBandRefusals()).toMatchObject([{ deleted: { name: 'Creep' } }]);
    noteBandRefusalShown(readBandRefusals()[0]?.key ?? '');
    await reopen();
    expect(readBandRefusals()).toEqual([]);
  });

  it('turn from refused to deleted when the song leaves later, and stay on the disk until then', async () => {
    server.brokenSongs.set('song-1', 409);
    await rename('song-1', 'Taken');
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    const [refusal] = readBandRefusals();
    expect(refusal).toMatchObject({ deleted: null, typedTexts: ['Taken'] });
    noteBandRefusalShown(refusal?.key ?? '');
    expect(readBand().refusals.listOf(readSessionMember() ?? '')).toHaveLength(1);
    server.songs = server.songs.filter(({ id }) => id !== 'song-1');
    await queryClient.refetchQueries({ queryKey: bandListKey('songs') });
    expect(readBandRefusals()).toMatchObject([{ deleted: { name: 'Creep' } }]);
  });

  it.each([
    ['the same thing is changed with success', async () => await rename('song-1', 'Allowed')],
    [
      'they are sent again with success',
      async () => {
        sendBandRefusalAgain(readBandRefusals()[0]?.key ?? '');
        await Promise.resolve();
      },
    ],
  ])('leave after the app was reopened, once %s', async (_when, succeed) => {
    server.brokenSongs.set('song-1', 409);
    await rename('song-1', 'Taken');
    await reopen();
    expect(readBandRefusals()).toMatchObject([{ typedTexts: ['Taken'] }]);
    server.brokenSongs.clear();
    await succeed();
    await vi.waitFor(() => expect(readBandRefusals()).toEqual([]));
  });

  it('never say that a song was deleted while the member deletes it', async () => {
    server.brokenSongs.set('song-1', 409);
    await rename('song-1', 'Taken');
    server.brokenSongs.clear();
    const { changes, collections } = readBand();
    const said: unknown[] = [];
    const show = (): void => void collections.songs.delete('song-1');
    const { answered } = changes.change({ request: 'deleteSong', show });
    const watching = setInterval(() => said.push(...readBandRefusals()), 0);
    await answered;
    clearInterval(watching);
    expect(said.filter((told) => Object(told).deleted !== null)).toEqual([]);
    expect(readBandRefusals()).toEqual([]);
  });

  it('do nothing once the band is stopped', () => {
    stopBand();
    noteBandRefusalShown('key-1');
    dismissBandRefusal('key-1');
    sendBandRefusalAgain('key-1');
    expect(readBandRefusals()).toEqual([]);
  });
});
