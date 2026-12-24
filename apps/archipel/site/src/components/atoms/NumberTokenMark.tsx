import { memo } from 'react';
import type { NumberToken } from '@domain/board/board.types';
import { GroundChip } from '@site/components/atoms/GroundChip';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { measureNumeralFont, measureTokenRadius } from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { formatGroundPlane, raiseAbove } from '@site/lib/board/board-tilt.utils';
import { listPipCentres, readTokenLook } from '@site/lib/board/board-token.utils';

interface NumberTokenMarkProps {
  readonly centre: Point;
  readonly token: NumberToken;
  readonly smallestFont: number;
}

const THICKNESS = HEX_RADIUS * MARK.token.thickness;

// @FollowsBlueprint atom-plain
export const NumberTokenMark = memo(function NumberTokenMark({
  centre,
  token,
  smallestFont,
}: NumberTokenMarkProps) {
  const radius = measureTokenRadius(smallestFont);
  const look = readTokenLook(token);
  return (
    <g data-token={token}>
      <GroundChip
        at={centre}
        radius={radius}
        thickness={THICKNESS}
        face={look.face}
        side="var(--color-sand-deep)"
        stroke="var(--color-ink)"
        strokeWidth={radius * look.stroke}
        strokeOpacity={look.strokeOpacity}
      />
      <g transform={formatGroundPlane(raiseAbove(centre, THICKNESS))} style={{ fill: look.ink }}>
        <text
          y={-radius * MARK.token.numeralLift}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.max(radius * look.font, measureNumeralFont(smallestFont))}
          className="font-display font-semibold"
        >
          {token}
        </text>
        {listPipCentres(radius, token).map((pip) => (
          <circle key={pip.x} cx={pip.x} cy={pip.y} r={radius * MARK.token.pip} />
        ))}
      </g>
    </g>
  );
});
