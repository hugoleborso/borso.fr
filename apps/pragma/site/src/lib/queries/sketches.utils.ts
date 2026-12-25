import type { BandRow } from '../band/band-lists.setup';

type SketchLane = BandRow<'sketchLanes'>;
type SketchClip = BandRow<'sketchClips'>;

export interface LanesWithClips {
  readonly lanes: readonly SketchLane[];
  readonly clips: readonly SketchClip[];
}

// @FollowsBlueprint utils-pure-module
export function selectLanesWithClips(
  compositionId: string,
  allLanes: readonly SketchLane[],
  allClips: readonly SketchClip[],
): LanesWithClips {
  const lanes = allLanes.filter((lane) => lane.compositionId === compositionId);
  const laneIds = new Set(lanes.map((lane) => lane.id));
  return { lanes, clips: allClips.filter((clip) => laneIds.has(clip.laneId)) };
}

export interface InspirationUse {
  readonly inspirationId: string;
  readonly compositionId: string;
}

// @FollowsBlueprint utils-pure-module
export function listInspirationUses(
  lanes: readonly SketchLane[],
  clips: readonly SketchClip[],
): InspirationUse[] {
  const compositionByLane = new Map(lanes.map((lane) => [lane.id, lane.compositionId]));
  return clips.flatMap(({ laneId, inspirationId }) => {
    const compositionId = compositionByLane.get(laneId);
    return compositionId === undefined ? [] : [{ inspirationId, compositionId }];
  });
}
