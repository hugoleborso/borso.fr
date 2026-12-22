import { memo } from 'react';
import { formatHex, roundForSvg } from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';

const HALF = 2;

interface SeaTileProps {
  readonly centre: Point;
}

function describeWave(centre: Point, depth: number): string {
  const { sea } = MARK;
  const span = HEX_RADIUS * sea.waveSpan;
  const rise = HEX_RADIUS * sea.waveRise;
  const startX = roundForSvg(centre.x - span);
  const startY = roundForSvg(centre.y + HEX_RADIUS * depth);
  return `M${startX} ${startY} q${roundForSvg(span / HALF)} ${roundForSvg(-rise)} ${roundForSvg(span)} 0 t${roundForSvg(span)} 0`;
}

// @FollowsBlueprint atom-plain
export const SeaTile = memo(function SeaTile({ centre }: SeaTileProps) {
  const { sea } = MARK;
  return (
    <g data-tile="sea">
      <polygon
        points={formatHex(centre, HEX_RADIUS * sea.radius)}
        strokeWidth={HEX_RADIUS * sea.stroke}
        strokeOpacity={sea.strokeOpacity}
        style={{ fill: 'var(--color-sea-tile)', stroke: 'var(--color-sea-tile-edge)' }}
      />
      <path
        d={`${describeWave(centre, sea.waveTop)} ${describeWave(centre, sea.waveBottom)}`}
        fill="none"
        strokeWidth={HEX_RADIUS * sea.waveStroke}
        strokeOpacity={sea.waveOpacity}
        strokeLinecap="round"
        style={{ stroke: 'var(--color-sea-tile-wave)' }}
      />
    </g>
  );
});
