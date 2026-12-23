import { memo } from 'react';
import { describeWake } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { bendWakes } from '@site/lib/board/board-wake.utils';
import type { PortLayout } from '@site/lib/board/port-placing.core';

interface PortWakesProps {
  readonly port: PortLayout;
}

// @FollowsBlueprint atom-plain
export const PortWakes = memo(function PortWakes({ port }: PortWakesProps) {
  const { port: proportions } = MARK;
  const wakes = bendWakes(port).map((wake) => describeWake(port.coin, wake));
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
});
