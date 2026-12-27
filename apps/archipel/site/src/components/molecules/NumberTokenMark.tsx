import { memo } from 'react';
import type { NumberToken } from '@domain/board/board.types';
import { BoardNumeral } from '@site/components/atoms/BoardNumeral';
import { PictureOnBoard } from '@site/components/molecules/PictureOnBoard';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { measureTokenFont } from '@site/lib/board/board-legibility.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { raiseAbove, SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { listPipCentres, readTokenInk } from '@site/lib/board/board-token.utils';
import { cutTilePicture } from '@site/lib/board/tile-atlas.core';

interface NumberTokenMarkProps {
  readonly centre: Point;
  readonly token: NumberToken;
  readonly radius: number;
  readonly smallestFont: number;
}

const { radius: DRAWN_RADIUS, thickness, baselineInFonts, pips } = MARK.token;

// @FollowsBlueprint molecule-presentational
export const NumberTokenMark = memo(function NumberTokenMark({
  centre,
  token,
  radius,
  smallestFont,
}: NumberTokenMarkProps) {
  const scale = radius / (HEX_RADIUS * DRAWN_RADIUS);
  const top = raiseAbove(centre, HEX_RADIUS * thickness * scale);
  const font = measureTokenFont(radius, smallestFont);
  return (
    <g data-token={token} style={{ fill: readTokenInk(token) }}>
      <PictureOnBoard
        cut={cutTilePicture('token', centre, scale)}
        plain={
          <ellipse
            cx={top.x}
            cy={top.y}
            rx={radius}
            ry={radius * SEEN_DEPTH}
            className="fill-token-face"
          />
        }
      />
      <BoardNumeral baseline={{ x: top.x, y: top.y + font * baselineInFonts }} font={font}>
        {token}
      </BoardNumeral>
      {listPipCentres(radius, token).map((pip) => (
        <circle key={pip.x} cx={top.x + pip.x} cy={top.y + pip.y} r={radius * pips.radius} />
      ))}
    </g>
  );
});
