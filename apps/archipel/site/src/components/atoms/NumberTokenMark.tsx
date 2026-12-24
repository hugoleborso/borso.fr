import { memo } from 'react';
import type { NumberToken } from '@domain/board/board.types';
import type { Point } from '@site/lib/board/board-geometry.core';
import { measureTokenRadius } from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { listPipCentres, readTokenLook } from '@site/lib/board/board-token.utils';

interface NumberTokenMarkProps {
  readonly centre: Point;
  readonly token: NumberToken;
  readonly smallestFont: number;
}

// @FollowsBlueprint atom-plain
export const NumberTokenMark = memo(function NumberTokenMark({
  centre,
  token,
  smallestFont,
}: NumberTokenMarkProps) {
  const radius = measureTokenRadius(smallestFont);
  const look = readTokenLook(token);
  const sideCircles = look.side === null ? [] : [look.side];
  return (
    <g data-token={token}>
      <circle
        cx={centre.x}
        cy={centre.y + radius * look.shadowDrop}
        r={radius}
        opacity={look.shadowOpacity}
        style={{ fill: 'black' }}
      />
      {sideCircles.map((side) => (
        <circle
          key={side}
          cx={centre.x}
          cy={centre.y + radius * MARK.token.hotSideDrop}
          r={radius}
          strokeWidth={radius * look.stroke}
          strokeOpacity={look.strokeOpacity}
          style={{ fill: side, stroke: 'var(--color-ink)' }}
        />
      ))}
      <circle
        cx={centre.x}
        cy={centre.y}
        r={radius}
        strokeWidth={radius * look.stroke}
        strokeOpacity={look.strokeOpacity}
        style={{ fill: look.face, stroke: 'var(--color-ink)' }}
      />
      <text
        x={centre.x}
        y={centre.y - radius * MARK.token.numeralLift}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={Math.max(radius * look.font, smallestFont)}
        className="font-display font-semibold"
        style={{ fill: look.ink }}
      >
        {token}
      </text>
      {listPipCentres(centre, radius, token).map((pip) => (
        <circle
          key={pip.x}
          cx={pip.x}
          cy={pip.y}
          r={radius * MARK.token.pip}
          style={{ fill: look.ink }}
        />
      ))}
    </g>
  );
});
