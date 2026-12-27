import type { DieFace as DieValue } from '@domain/dice.types';

interface DieFaceProps {
  readonly value: DieValue;
  readonly size: number;
}

type Pip = readonly [across: number, down: number];

const SIDE = 34;
const PIP_RADIUS = 3.4;
const NEAR = 8.5;
const MIDDLE = 17;
const FAR = 25.5;
const RISING: readonly Pip[] = [
  [FAR, NEAR],
  [NEAR, FAR],
];
const FALLING: readonly Pip[] = [
  [NEAR, NEAR],
  [FAR, FAR],
];
const CENTRE: readonly Pip[] = [[MIDDLE, MIDDLE]];
const SIDES: readonly Pip[] = [
  [NEAR, MIDDLE],
  [FAR, MIDDLE],
];

const PIPS: Readonly<Record<DieValue, readonly Pip[]>> = {
  1: CENTRE,
  2: RISING,
  3: [...RISING, ...CENTRE],
  4: [...RISING, ...FALLING],
  5: [...RISING, ...FALLING, ...CENTRE],
  6: [...RISING, ...FALLING, ...SIDES],
};

// @FollowsBlueprint atom-generated-illustration
export function DieFace({ value, size }: DieFaceProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${SIDE} ${SIDE}`}
      aria-hidden="true"
      data-die={value}
    >
      {PIPS[value].map(([across, down]) => (
        <circle
          key={`${across}-${down}`}
          cx={across}
          cy={down}
          r={PIP_RADIUS}
          className="fill-ink-on-panel"
        />
      ))}
    </svg>
  );
}
