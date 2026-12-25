import { BRASS_FACE_ID, BRASS_GLOW_ID, BRASS_SHEEN_ID } from '@site/components/atoms/BoardDefs';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface BrassTileProps {
  readonly centre: Point;
  readonly isChosen: boolean;
}

// @FollowsBlueprint atom-plain
export function BrassTile({ centre, isChosen }: BrassTileProps) {
  const { brassTile } = MARK;
  const fillet = isChosen
    ? { at: brassTile.chosenFillet, rim: brassTile.chosenRim, brass: brassTile.chosenBrass }
    : { at: brassTile.fillet, rim: brassTile.rim, brass: brassTile.brass };
  const outline = formatHex(centre, HEX_RADIUS * fillet.at);
  return (
    <g data-tile-mark={isChosen ? 'chosen' : 'possible'}>
      <polygon
        points={formatHex(centre, HEX_RADIUS * brassTile.glow)}
        fill={`url(#${isChosen ? BRASS_FACE_ID : BRASS_GLOW_ID})`}
      />
      <polygon
        points={outline}
        strokeWidth={HEX_RADIUS * fillet.rim}
        strokeLinejoin="round"
        className="stroke-brass-edge fill-none"
      />
      <polygon
        points={outline}
        strokeWidth={HEX_RADIUS * fillet.brass}
        strokeLinejoin="round"
        fill="none"
        stroke={`url(#${BRASS_SHEEN_ID})`}
      />
      {isChosen ? (
        <ellipse
          cx={centre.x}
          cy={centre.y}
          rx={HEX_RADIUS * brassTile.coin}
          ry={HEX_RADIUS * brassTile.coin * SEEN_DEPTH}
          strokeWidth={HEX_RADIUS * brassTile.coinRim}
          fill={`url(#${BRASS_SHEEN_ID})`}
          className="stroke-brass-edge"
        />
      ) : null}
    </g>
  );
}
