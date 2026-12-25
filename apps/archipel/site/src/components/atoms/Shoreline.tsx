import { memo } from 'react';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { formatGroundPlane, measureRise } from '@site/lib/board/board-tilt.utils';
import { formatShore } from '@site/lib/board/board-shore.utils';

interface ShorelineProps {
  readonly landCentres: readonly Point[];
}

const { band, thickness } = MARK.shore;
const SEA_LEVEL = measureRise(HEX_RADIUS * MARK.tile.thickness);

const LAYERS = [
  { name: 'shoal-far', width: band.far, drop: 0, className: 'fill-shoal-far stroke-shoal-far' },
  { name: 'shoal', width: band.middle, drop: 0, className: 'fill-shoal stroke-shoal' },
  { name: 'shoal-near', width: band.near, drop: 0, className: 'fill-shoal-near stroke-shoal-near' },
  { name: 'foam', width: band.foam, drop: 0, className: 'fill-foam stroke-foam' },
  {
    name: 'sand-deep',
    width: band.sand,
    drop: thickness,
    className: 'fill-sand-deep stroke-sand-deep',
  },
  { name: 'sand', width: band.sand, drop: 0, className: 'fill-sand stroke-sand' },
] as const;

// @FollowsBlueprint atom-plain
export const Shoreline = memo(function Shoreline({ landCentres }: ShorelineProps) {
  const shore = formatShore(landCentres);
  return (
    <g strokeLinejoin="round">
      {LAYERS.map((layer) => (
        <path
          key={layer.name}
          d={shore}
          transform={formatGroundPlane({
            x: 0,
            y: SEA_LEVEL + measureRise(HEX_RADIUS * layer.drop),
          })}
          strokeWidth={HEX_RADIUS * layer.width}
          className={layer.className}
          data-shore={layer.name}
        />
      ))}
    </g>
  );
});
