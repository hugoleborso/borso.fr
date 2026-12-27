// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { BandProvider } from '../band/band-provider.test-utils';
import { listWrites, stubBand, whenBandIsRead } from '../band/band-start.test-utils';
import { readBand } from '../band/band.setup';
import { isRecordGone } from '../missing-record.utils';
import { useBandLinks } from './band-links.queries';
import {
  useCatalogueComposition,
  useCompositions,
  useDeleteComposition,
} from './compositions.queries';
import { useImprovementsList, useUpdateImprovement } from './improvements.queries';
import { useInspirationsList } from './inspirations.queries';
import { createIsolatedQueryClient, type FetchStub, jsonResponse } from './queries.test-utils';
import { useSketch } from './sketches.queries';

const NOVEMBER = '2026-11-01T10:00:00.000Z';
const DECEMBER = '2026-12-01T10:00:00.000Z';
const FIRST = { id: 'compo-1', title: 'New 7', songId: null, createdAt: NOVEMBER };
const LAST = { id: 'compo-2', title: 'New 8', songId: 'song-1', createdAt: DECEMBER };
const BRASS = { id: 'lane-1', compositionId: 'compo-1', name: 'Brass', position: 1 };
const DRUMS = { id: 'lane-2', compositionId: 'compo-1', name: 'Drums', position: 0 };
const VOICE = { id: 'lane-3', compositionId: 'compo-2', name: 'Voice', position: 0 };
const LATE = { id: 'clip-1', laneId: 'lane-1', inspirationId: 'insp-1', offsetSeconds: 9 };
const EARLY = { id: 'clip-2', laneId: 'lane-2', inspirationId: 'insp-1', offsetSeconds: 2 };
const ELSEWHERE = { id: 'clip-3', laneId: 'lane-3', inspirationId: 'insp-1', offsetSeconds: 0 };
const OLD_IDEA = { id: 'insp-1', title: 'Naima', createdAt: NOVEMBER, sketchCount: 5 };
const NEW_IDEA = { id: 'insp-2', title: 'So What', createdAt: DECEMBER, sketchCount: 5 };
const LOUDER = { id: 'better-1', title: 'Louder', status: 'idea', voteCount: 3, createdAt: '2026' };
const DARKER = { ...LOUDER, id: 'better-2', title: 'Darker', voteCount: 1 };
const PHOTOS = { id: 'link-1', label: 'Photos', createdAt: DECEMBER };
const VIDEOS = { id: 'link-2', label: 'Videos', createdAt: NOVEMBER };

const LISTS: Readonly<Record<string, object>> = {
  '/api/compositions': { compositions: [FIRST, LAST] },
  '/api/sketches/lanes': { lanes: [BRASS, DRUMS, VOICE] },
  '/api/sketches/clips': { clips: [LATE, EARLY, ELSEWHERE] },
  '/api/inspirations': { inspirations: [OLD_IDEA, NEW_IDEA] },
  '/api/improvements': { improvements: [DARKER, LOUDER] },
  '/api/band-links': { bandLinks: [PHOTOS, VIDEOS] },
};

function listIds(rows: readonly { readonly id: string }[] | undefined): readonly string[] {
  return (rows ?? []).map(({ id }) => id);
}

// @FollowsBlueprint test-query-hook
describe('what the pages of the band read and change on the phone', () => {
  const server = { stub: stubBand({}) };

  afterEach(() => {
    cleanup();
    server.stub.restore();
  });

  async function open<Opened>(
    useOpened: () => Opened,
    lists: Readonly<Record<string, object>> = LISTS,
  ) {
    server.stub.restore();
    const stub: FetchStub = stubBand(lists, async () => jsonResponse({}));
    server.stub = stub;
    const client = createIsolatedQueryClient();
    const { result } = renderHook(useOpened, {
      wrapper: ({ children }: { readonly children: ReactNode }): JSX.Element => (
        <BandProvider isSendingChanges client={client}>
          {children}
        </BandProvider>
      ),
    });
    await whenBandIsRead(client);
    return result;
  }

  it('lists the compositions and the inspirations from the newest, and the links from the oldest', async () => {
    const read = await open(() => ({
      compositions: useCompositions().data,
      inspirations: useInspirationsList().data,
      links: useBandLinks().data,
    }));
    expect(listIds(read.current.compositions?.compositions)).toEqual(['compo-2', 'compo-1']);
    expect(listIds(read.current.inspirations?.inspirations)).toEqual(['insp-2', 'insp-1']);
    expect(listIds(read.current.links?.bandLinks)).toEqual(['link-2', 'link-1']);
  });

  it('opens the sketch of one composition, its lanes by place and its clips by moment', async () => {
    const sketch = await open(() => useSketch('compo-1'));
    expect(sketch.current.data?.sketch.composition).toMatchObject(FIRST);
    expect(listIds(sketch.current.data?.sketch.lanes)).toEqual(['lane-2', 'lane-1']);
    expect(listIds(sketch.current.data?.sketch.clips)).toEqual(['clip-2', 'clip-1']);
  });

  it('says that a composition is gone', async () => {
    const sketch = await open(() => useSketch('compo-gone'));
    expect(isRecordGone(sketch.current.error)).toBe(true);
  });

  it('counts the sketches of an inspiration from the clips on the phone', async () => {
    const list = await open(useInspirationsList);
    expect(list.current.data?.inspirations.map(({ sketchCount }) => sketchCount)).toEqual([0, 2]);
  });

  it('keeps the count of the server while the clips are not read', async () => {
    const { '/api/sketches/clips': _unread, ...lists } = LISTS;
    const list = await open(useInspirationsList, { ...lists, '/api/sketches/clips': {} });
    expect(list.current.data?.inspirations.map(({ sketchCount }) => sketchCount)).toEqual([5, 5]);
  });

  it('drops an improvement below the open ones the moment it is shipped', async () => {
    const page = await open(() => ({
      list: useImprovementsList(),
      update: useUpdateImprovement(),
    }));
    expect(listIds(page.current.list.data?.improvements)).toEqual(['better-1', 'better-2']);
    await act(() =>
      page.current.update.mutateAsync({ id: 'better-1', status: 'shipped', seen: 'as-shown' }),
    );
    expect(listIds(page.current.list.data?.improvements)).toEqual(['better-2', 'better-1']);
  });

  it('deletes a composition with its own lanes and clips, and no other', async () => {
    const page = await open(useDeleteComposition);
    act(() => page.current.mutate({ id: 'compo-1' }));
    const { compositions, sketchLanes, sketchClips } = readBand().collections;
    await waitFor(() => expect(listIds(compositions.toArray)).toEqual(['compo-2']));
    expect(listIds(sketchLanes.toArray)).toEqual(['lane-3']);
    expect(listIds(sketchClips.toArray)).toEqual(['clip-3']);
  });

  it('adds a composition to the catalogue once, linked to the song it creates', async () => {
    const page = await open(useCatalogueComposition);
    act(() => {
      page.current.mutate({ id: 'compo-1' });
      page.current.mutate({ id: 'compo-1' });
      page.current.mutate({ id: 'compo-2' });
    });
    const { compositions, songs } = readBand().collections;
    await waitFor(() => expect(songs.toArray).toHaveLength(1));
    expect(compositions.get('compo-1')?.songId).toBe(songs.toArray[0]?.id);
    await waitFor(() =>
      expect(listWrites(server.stub)).toEqual(['POST /api/compositions/compo-1/catalogue']),
    );
  });
});
