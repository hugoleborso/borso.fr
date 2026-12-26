import { memo } from 'react';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { formatGroundPlane, measureRise } from '@site/lib/board/board-tilt.utils';
import { formatShore } from '@site/lib/board/board-shore.utils';

interface ShorelineProps {
  readonly shoreCentres: readonly Point[];
}

const { band } = MARK.shore;
const SEA_PLANE = formatGroundPlane({ x: 0, y: measureRise(HEX_RADIUS * MARK.tile.thickness) });

const LAYERS = [
  { name: 'shoal-far', width: band.far, className: 'fill-shoal-far stroke-shoal-far' },
  { name: 'shoal', width: band.middle, className: 'fill-shoal stroke-shoal' },
  { name: 'shoal-near', width: band.near, className: 'fill-shoal-near stroke-shoal-near' },
  { name: 'foam', width: band.foam, className: 'fill-foam stroke-foam' },
] as const;

// @FollowsBlueprint atom-plain
export const Shoreline = memo(function Shoreline({ shoreCentres }: ShorelineProps) {
  const shore = formatShore(shoreCentres);
  return (
    <g strokeLinejoin="round">
      {LAYERS.map((layer) => (
        <path
          key={layer.name}
          d={shore}
          transform={SEA_PLANE}
          strokeWidth={HEX_RADIUS * layer.width}
          className={layer.className}
          data-shore={layer.name}
        />
      ))}
    </g>
  );
});
