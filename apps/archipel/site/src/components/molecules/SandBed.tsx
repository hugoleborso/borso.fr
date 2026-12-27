import { memo } from 'react';
import { AtlasImage } from '@site/components/atoms/AtlasImage';
import { formatHex } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureRise } from '@site/lib/board/board-tilt.utils';
import { TILE_SHEET_SOURCE, useAreTilePicturesReady } from '@site/lib/board/figure-images.store';
import { cutTilePicture, type SandPicture, TILE_SHEET } from '@site/lib/board/tile-atlas.core';

interface SandBedProps {
  readonly shoreCentres: readonly Point[];
}

const LAYERS: readonly SandPicture[] = ['beach', 'sand', 'shade'];
const { beach } = MARK.tile;
const DROP = measureRise(HEX_RADIUS * beach.drop);

// @FollowsBlueprint molecule-presentational
export const SandBed = memo(function SandBed({ shoreCentres }: SandBedProps) {
  const isPictured = useAreTilePicturesReady();
  if (!isPictured) {
    return (
      <g data-sand="plain" className="fill-sand">
        {shoreCentres.map(({ x, y }) => (
          <polygon
            key={`${x} ${y}`}
            points={formatHex({ x, y: y + DROP }, HEX_RADIUS * beach.radius)}
          />
        ))}
      </g>
    );
  }
  return LAYERS.map((layer) => (
    <g key={layer} data-sand={layer}>
      {shoreCentres.map((centre) => (
        <AtlasImage
          key={`${centre.x} ${centre.y}`}
          source={TILE_SHEET_SOURCE}
          sheet={TILE_SHEET}
          cut={cutTilePicture(layer, centre)}
        />
      ))}
    </g>
  ));
});
