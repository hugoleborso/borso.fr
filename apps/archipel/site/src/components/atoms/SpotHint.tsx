import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';

interface SpotHintProps {
  readonly at: Point;
  readonly isChosen: boolean;
}

const DOT = { radius: 0.09, stroke: 0.035 } as const;
const RING = { radius: 0.24, stroke: 0.07 } as const;

// @FollowsBlueprint atom-plain
export function SpotHint({ at, isChosen }: SpotHintProps) {
  return (
    <g data-spot-hint={isChosen ? 'chosen' : 'open'}>
      {isChosen ? (
        <>
          <circle
            cx={at.x}
            cy={at.y}
            r={HEX_RADIUS * RING.radius}
            strokeWidth={HEX_RADIUS * (RING.stroke + DOT.stroke)}
            className="stroke-piece-outline fill-none"
          />
          <circle
            cx={at.x}
            cy={at.y}
            r={HEX_RADIUS * RING.radius}
            strokeWidth={HEX_RADIUS * RING.stroke}
            className="stroke-lamp fill-none"
          />
        </>
      ) : null}
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * DOT.radius}
        strokeWidth={HEX_RADIUS * DOT.stroke}
        className="fill-brass-pale stroke-brass-edge"
      />
    </g>
  );
}
