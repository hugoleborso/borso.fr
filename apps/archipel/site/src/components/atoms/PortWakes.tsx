import { describeWake } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import type { PortLayout } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface PortWakesProps {
  readonly port: PortLayout;
}

const SIDES = [-1, 1] as const;

// @FollowsBlueprint atom-plain
export function PortWakes({ port }: PortWakesProps) {
  const { port: proportions } = MARK;
  const wakes = SIDES.map((side, index) =>
    describeWake(port.coin, port.corners[index] ?? port.coin, port.outward, {
      side,
      radius: HEX_RADIUS,
    }),
  );
  return (
    <g fill="none" strokeLinecap="round" data-testid="port-wakes">
      {wakes.map((wake) => (
        <g key={wake}>
          <path
            d={wake}
            strokeWidth={HEX_RADIUS * proportions.wakeUnder}
            opacity={proportions.wakeUnderOpacity}
            style={{ stroke: 'var(--color-wake)' }}
          />
          <path
            d={wake}
            strokeWidth={HEX_RADIUS * proportions.wakeOver}
            strokeOpacity={proportions.wakeOverOpacity}
            strokeDasharray={`${HEX_RADIUS * proportions.wakeDash} ${HEX_RADIUS * proportions.wakeGap}`}
            style={{ stroke: 'var(--color-on-dark)' }}
          />
        </g>
      ))}
    </g>
  );
}
