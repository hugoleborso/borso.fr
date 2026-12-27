import { SUN_FACE_ID, SUN_GLOW_ID, SUN_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface SunTileProps {
  readonly centre: Point;
  readonly isChosen: boolean;
}

// @FollowsBlueprint atom-plain
export function SunTile({ centre, isChosen }: SunTileProps) {
  const { sunTile } = MARK;
  const fillet = isChosen
    ? { at: sunTile.chosenFillet, rim: sunTile.chosenRim, band: sunTile.chosenBand }
    : { at: sunTile.fillet, rim: sunTile.rim, band: sunTile.band };
  const outline = formatHex(centre, HEX_RADIUS * fillet.at);
  return (
    <g data-tile-mark={isChosen ? 'chosen' : 'possible'}>
      <polygon
        points={formatHex(centre, HEX_RADIUS * sunTile.glow)}
        fill={`url(#${isChosen ? SUN_FACE_ID : SUN_GLOW_ID})`}
      />
      <polygon
        points={outline}
        strokeWidth={HEX_RADIUS * fillet.rim}
        strokeLinejoin="round"
        className="stroke-sun-rim fill-none"
      />
      <polygon
        points={outline}
        strokeWidth={HEX_RADIUS * fillet.band}
        strokeLinejoin="round"
        fill="none"
        stroke={`url(#${SUN_SHEEN_ID})`}
      />
      {isChosen ? (
        <ellipse
          cx={centre.x}
          cy={centre.y}
          rx={HEX_RADIUS * sunTile.coin}
          ry={HEX_RADIUS * sunTile.coin * SEEN_DEPTH}
          strokeWidth={HEX_RADIUS * sunTile.coinRim}
          fill={`url(#${SUN_SHEEN_ID})`}
          className="stroke-sun-rim"
        />
      ) : null}
    </g>
  );
}
