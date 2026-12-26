import type { ReactNode } from 'react';
import { roundForSvg } from '@site/lib/board/board-drawing.utils';
import type { Point } from '@site/lib/board/board-geometry.core';

interface BoardNumeralProps {
  readonly baseline: Point;
  readonly font: number;
  readonly children: ReactNode;
}

const FONT_SAFARI_DRAWS_WHOLE = 100;
const SCALE_DECIMALS = 6;

// @FollowsBlueprint atom-plain
export function BoardNumeral({ baseline, font, children }: BoardNumeralProps) {
  const scale = Number((font / FONT_SAFARI_DRAWS_WHOLE).toFixed(SCALE_DECIMALS));
  return (
    <text
      transform={`translate(${roundForSvg(baseline.x)} ${roundForSvg(baseline.y)}) scale(${scale})`}
      textAnchor="middle"
      fontSize={FONT_SAFARI_DRAWS_WHOLE}
      className="font-display font-semibold"
    >
      {children}
    </text>
  );
}
