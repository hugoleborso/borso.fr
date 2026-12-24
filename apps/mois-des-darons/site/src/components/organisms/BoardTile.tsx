/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { nameTile, selectTileTone, TILE_TONE_CLASS } from './board-tile.core';
import { BoardComponentSheet } from './BoardComponentSheet';
import { useTileSlider } from './tile-slider.hook';
import { TileFace } from './TileFace';
import { TilePosition } from './TilePosition';
import { TileSliderBar } from './TileSliderBar';

interface BoardTileProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
  readonly isEnlarged: boolean;
  readonly onEnlarge: () => void;
  readonly onReduce: () => void;
}

// @FollowsBlueprint organism-presentational
export function BoardTile({ component, data, isEnlarged, onEnlarge, onReduce }: BoardTileProps) {
  const { t } = useTranslation();
  const { nameComponent } = useBoardWording(data);
  const slider = useTileSlider(component, data);
  const title = nameTile(component, nameComponent(component), t('boards.kind.text'));
  return (
    <section
      ref={slider.play.pauseOnceGone}
      className={clsx(
        'flex min-w-0 flex-1 flex-col @container-size/tile',
        TILE_TONE_CLASS[selectTileTone(component)],
      )}
    >
      <TileFace
        component={component}
        data={data}
        position={slider.drawnPosition}
        positionNote={
          slider.course === null ? null : (
            <TilePosition cells={component.cells} slider={slider} data={data} />
          )
        }
        action="enlarge"
        actionLabel={t('boards.enlarge', { title })}
        onOpen={onEnlarge}
      />
      <TileSliderBar place="tile" slider={slider} data={data} />
      {isEnlarged ? (
        <BoardComponentSheet
          component={component}
          data={data}
          position={slider.drawnPosition}
          sliderBar={<TileSliderBar place="sheet" slider={slider} data={data} />}
          onClose={onReduce}
        />
      ) : null}
    </section>
  );
}
