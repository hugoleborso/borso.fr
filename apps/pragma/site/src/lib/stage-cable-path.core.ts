import { measureDistance, movePointTowards, type StagePoint } from './stage-geometry.core';

export interface CableSegment {
  readonly from: StagePoint;
  readonly corner: StagePoint | null;
  readonly to: StagePoint;
}

interface CableProgress {
  readonly start: StagePoint;
  readonly corner: StagePoint;
  readonly segments: readonly CableSegment[];
}

const BEND_RADIUS = 0.12;
const BEND_SHARE_OF_SIDE = 0.45;

function bendAround({ start, corner, segments }: CableProgress, next: StagePoint): CableProgress {
  const radius = Math.min(
    BEND_RADIUS,
    measureDistance(start, corner) * BEND_SHARE_OF_SIDE,
    measureDistance(corner, next) * BEND_SHARE_OF_SIDE,
  );
  const before = movePointTowards(corner, start, radius);
  const after = movePointTowards(corner, next, radius);
  return {
    start: after,
    corner: next,
    segments: [
      ...segments,
      { from: start, corner: null, to: before },
      { from: before, corner, to: after },
    ],
  };
}

// @FollowsBlueprint core-projection
export function listCableSegments(points: readonly StagePoint[]): readonly CableSegment[] {
  const [first, second, ...others] = points;
  // Stryker disable next-line ConditionalExpression: equivalent mutant, a list with no first point has no second one either.
  if (first === undefined || second === undefined) return [];
  const { start, corner, segments } = others.reduce<CableProgress>(bendAround, {
    start: first,
    corner: second,
    segments: [],
  });
  return [...segments, { from: start, corner: null, to: corner }];
}

export function measureCableMetres(points: readonly StagePoint[]): number {
  const spans = points.flatMap((point, index) =>
    points
      .slice(index + 1)
      .slice(0, 1)
      .map((next) => measureDistance(point, next)),
  );
  return Math.ceil(spans.reduce((metres, span) => metres + span, 0));
}
