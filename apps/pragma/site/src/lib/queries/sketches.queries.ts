/** @Feature sketches */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRow } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import { type LanesWithClips, selectLanesWithClips } from './sketches.utils';

export interface SketchRecord extends LanesWithClips {
  readonly composition: BandRow<'compositions'>;
}

export type SketchClipRecord = BandRow<'sketchClips'>;

export interface LaneAddition {
  readonly compositionId: string;
  readonly id: string;
  readonly name: string;
  readonly position: number;
}

export interface LaneRemoval {
  readonly compositionId: string;
  readonly laneId: string;
}

export interface LaneRename extends LaneRemoval {
  readonly name: string;
  readonly nameSeen: string;
}

export interface ClipPlacement {
  readonly compositionId: string;
  readonly id: string;
  readonly laneId: string;
  readonly inspirationId: string;
  readonly offsetSeconds: number;
}

export interface ClipRemoval {
  readonly compositionId: string;
  readonly clipId: string;
}

export interface ClipMove extends ClipRemoval {
  readonly laneId: string;
  readonly offsetSeconds: number;
}

// @FollowsBlueprint query-band-read
export function useSketch(compositionId: string) {
  const { collections } = readBand();
  const { data: composition } = useLiveQuery((query) =>
    query
      .from({ composition: collections.compositions })
      .where(({ composition: row }) => eq(row.id, compositionId))
      .findOne(),
  );
  const { data: lanes } = useLiveQuery((query) =>
    query
      .from({ lane: collections.sketchLanes })
      .where(({ lane }) => eq(lane.compositionId, compositionId))
      .orderBy(({ lane }) => lane.position)
      .orderBy(({ lane }) => lane.id),
  );
  const { data: clips } = useLiveQuery((query) =>
    query
      .from({ clip: collections.sketchClips })
      .orderBy(({ clip }) => clip.offsetSeconds)
      .orderBy(({ clip }) => clip.id),
  );
  const sketch = useMemo((): { readonly sketch: SketchRecord } | undefined => {
    if (composition === undefined) return undefined;
    return { sketch: { composition, ...selectLanesWithClips(compositionId, lanes, clips) } };
  }, [compositionId, composition, lanes, clips]);
  return useBandRow(['compositions', 'sketchLanes', 'sketchClips'], sketch, {
    page: { collection: 'compositions', key: compositionId },
    ownerId: compositionId,
  });
}

// @FollowsBlueprint query-band-change
export function useAddSketchLane() {
  const { sketchLanes } = readBand().collections;
  return useBandChange((lane: LaneAddition) =>
    changeBand('addSketchLane', () => {
      sketchLanes.insert({ ...lane });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useRenameSketchLane() {
  const { sketchLanes } = readBand().collections;
  return useBandChange(({ laneId, name, nameSeen }: LaneRename) =>
    changeBandRow('renameSketchLane', 'sketchLanes', laneId, {
      patch: { name },
      draw: () => {
        sketchLanes.update(laneId, (lane) => {
          Object.assign(lane, { name });
        });
      },
      seen: { name: nameSeen },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteSketchLane() {
  const { sketchLanes, sketchClips } = readBand().collections;
  return useBandChange(({ laneId }: LaneRemoval) =>
    changeBand('deleteSketchLane', () => {
      const isListed = sketchLanes.has(laneId);
      if (!isListed) return;
      const clips = sketchClips.toArray.filter((clip) => clip.laneId === laneId);
      sketchLanes.delete(laneId);
      for (const clip of clips) sketchClips.delete(clip.id);
    }),
  );
}

// @FollowsBlueprint query-band-change
export function usePlaceSketchClip() {
  const { sketchClips } = readBand().collections;
  return useBandChange(({ compositionId, ...clip }: ClipPlacement) =>
    changeBand(
      'placeSketchClip',
      () => {
        sketchClips.insert(clip);
      },
      { compositionId },
    ),
  );
}

// @FollowsBlueprint query-band-change
export function useMoveSketchClip() {
  const { sketchClips } = readBand().collections;
  return useBandChange(({ compositionId, clipId, laneId, offsetSeconds }: ClipMove) =>
    changeBandRow('moveSketchClip', 'sketchClips', clipId, {
      patch: { laneId, offsetSeconds },
      draw: () => {
        sketchClips.update(clipId, (clip) => {
          Object.assign(clip, { laneId, offsetSeconds });
        });
      },
      seen: 'as-shown',
      input: { compositionId },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useRemoveSketchClip() {
  const { sketchClips } = readBand().collections;
  return useBandChange(({ compositionId, clipId }: ClipRemoval) =>
    changeBand(
      'removeSketchClip',
      () => {
        const isListed = sketchClips.has(clipId);
        if (isListed) sketchClips.delete(clipId);
      },
      { compositionId },
    ),
  );
}
