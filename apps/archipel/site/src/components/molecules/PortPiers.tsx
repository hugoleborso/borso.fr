import { memo } from 'react';
import { PictureOnBoard } from '@site/components/molecules/PictureOnBoard';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { layOutPiers, PLANK_PITCH } from '@site/lib/board/board-pier.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { PortLayout } from '@site/lib/board/port-placing.core';
import { cutPierPicture } from '@site/lib/board/tile-atlas.core';

interface PortPiersProps {
  readonly port: PortLayout;
}

const HALF = 2;
const WIDTH = HEX_RADIUS * MARK.port.pier.width;

// @FollowsBlueprint molecule-presentational
export const PortPiers = memo(function PortPiers({ port }: PortPiersProps) {
  return (
    <g data-testid="port-piers">
      {layOutPiers(port).map(({ plane, start, planks }) => (
        <g key={plane} transform={plane}>
          <PictureOnBoard
            cut={cutPierPicture(start, planks)}
            plain={
              <rect
                x={start}
                y={-WIDTH / HALF}
                width={planks * PLANK_PITCH}
                height={WIDTH}
                className="fill-frame-wood-light"
              />
            }
          />
        </g>
      ))}
    </g>
  );
});
