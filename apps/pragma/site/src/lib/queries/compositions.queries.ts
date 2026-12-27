/** @Feature compositions */

import { CATALOGUE_SONG_FIELDS } from '@domain/song-origin.core';
import { useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import { selectLanesWithClips } from './sketches.utils';
import { buildOptimisticSong } from './song-cache.core';

export type CompositionRecord = BandRow<'compositions'>;

export interface CompositionCreation {
  readonly id: string;
  readonly title: string;
}

// @FollowsBlueprint query-band-read
export function useCompositions() {
  const { collections } = readBand();
  const { data: compositions } = useLiveQuery((query) =>
    query
      .from({ composition: collections.compositions })
      .orderBy(({ composition }) => composition.createdAt, 'desc')
      .orderBy(({ composition }) => composition.id, 'desc'),
  );
  return useBandRead(
    ['compositions'],
    useMemo(() => ({ compositions }), [compositions]),
  );
}

// @FollowsBlueprint query-band-change
export function useCreateComposition() {
  const { compositions } = readBand().collections;
  return useBandChange(({ id, title }: CompositionCreation) =>
    changeBand('createComposition', () => {
      compositions.insert({ id, title, songId: null, createdAt: new Date().toISOString() });
    }),
  );
}

interface CompositionRename {
  readonly id: string;
  readonly title: string;
  readonly titleSeen: string;
}

// @FollowsBlueprint query-band-change
export function useRenameComposition() {
  const { compositions } = readBand().collections;
  return useBandChange(({ id, title, titleSeen }: CompositionRename) =>
    changeBandRow('renameComposition', 'compositions', id, {
      patch: { title },
      draw: () => {
        compositions.update(id, (composition) => {
          Object.assign(composition, { title });
        });
      },
      seen: { title: titleSeen },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteComposition() {
  const { compositions, sketchLanes, sketchClips } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteComposition', () => {
      const isListed = compositions.has(id);
      if (!isListed) return;
      const { lanes, clips } = selectLanesWithClips(id, sketchLanes.toArray, sketchClips.toArray);
      compositions.delete(id);
      for (const lane of lanes) sketchLanes.delete(lane.id);
      for (const clip of clips) sketchClips.delete(clip.id);
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useCatalogueComposition() {
  const { compositions, songs } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) => {
    const songId = crypto.randomUUID();
    return changeBandRow('catalogueComposition', 'compositions', id, {
      patch: { songId },
      seen: 'as-shown',
      draw: () => {
        const composition = compositions.get(id);
        if (composition === undefined || composition.songId !== null) return;
        const { title } = composition;
        compositions.update(id, (row) => {
          Object.assign(row, { songId });
        });
        const createdAt = new Date().toISOString();
        songs.insert(buildOptimisticSong(songId, createdAt, { title, ...CATALOGUE_SONG_FIELDS }));
      },
    });
  });
}
