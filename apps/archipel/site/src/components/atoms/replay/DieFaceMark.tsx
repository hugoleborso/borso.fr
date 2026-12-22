import type { DieFace } from '@domain/dice.types';

const NEAR = 1;
const MIDDLE = 2;
const FAR = 3;

const PIPS: Readonly<Record<DieFace, readonly (readonly [number, number])[]>> = {
  1: [[MIDDLE, MIDDLE]],
  2: [
    [NEAR, NEAR],
    [FAR, FAR],
  ],
  3: [
    [NEAR, NEAR],
    [MIDDLE, MIDDLE],
    [FAR, FAR],
  ],
  4: [
    [NEAR, NEAR],
    [FAR, NEAR],
    [NEAR, FAR],
    [FAR, FAR],
  ],
  5: [
    [NEAR, NEAR],
    [FAR, NEAR],
    [MIDDLE, MIDDLE],
    [NEAR, FAR],
    [FAR, FAR],
  ],
  6: [
    [NEAR, NEAR],
    [FAR, NEAR],
    [NEAR, MIDDLE],
    [FAR, MIDDLE],
    [NEAR, FAR],
    [FAR, FAR],
  ],
};

const PIP_STEP = 4;
const PIP_RADIUS = 1.4;
const FACE_SIZE = 16;

interface DieFaceMarkProps {
  readonly face: DieFace;
}

// @FollowsBlueprint atom-plain
export function DieFaceMark({ face }: DieFaceMarkProps) {
  return (
    <svg
      viewBox={`0 0 ${FACE_SIZE} ${FACE_SIZE}`}
      className="text-ink size-4 shrink-0"
      aria-label={String(face)}
      role="img"
    >
      <rect x="0.5" y="0.5" width="15" height="15" rx="3" fill="currentColor" />
      {PIPS[face].map(([column, row]) => (
        <circle
          key={`${column}-${row}`}
          cx={column * PIP_STEP}
          cy={row * PIP_STEP}
          r={PIP_RADIUS}
          className="fill-parchment"
        />
      ))}
    </svg>
  );
}
