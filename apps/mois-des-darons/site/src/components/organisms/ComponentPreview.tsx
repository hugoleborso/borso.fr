/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { BoardDrawing } from './BoardDrawing';
import { selectTileTone, TILE_TONE_CLASS } from './board-tile.core';
import { useTileSlider } from './tile-slider.hook';
import { TileSliderBar } from './TileSliderBar';

const CLASS_BY_SHAPE = { small: 'max-w-60 lg:max-h-80 lg:max-w-88', wide: 'lg:max-h-136' } as const;

interface ComponentPreviewProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
}

// @FollowsBlueprint organism-presentational
export function ComponentPreview({ component, data }: ComponentPreviewProps) {
  const slider = useTileSlider(component, data);
  return (
    <section
      ref={slider.play.pauseOnceGone}
      className={clsx(
        'flex min-w-0 flex-1 flex-col',
        CLASS_BY_SHAPE[component.cells === 1 ? 'small' : 'wide'],
        TILE_TONE_CLASS[selectTileTone(component)],
      )}
    >
      <div className="relative flex min-h-0 flex-1 flex-col overflow-clip px-2.5 py-2 lg:px-4 lg:py-3">
        <div className="relative min-h-0 flex-1">
          <BoardDrawing
            kind={component.kind}
            component={component}
            data={data}
            position={slider.drawnPosition}
            focus={null}
          />
        </div>
      </div>
      <TileSliderBar place="preview" slider={slider} data={data} />
    </section>
  );
}
