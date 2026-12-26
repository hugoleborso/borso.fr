/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { MoveBar } from '../molecules/MoveBar';
import { nameTile, selectTileTone, TILE_TONE_CLASS } from './board-tile.core';
import { useTileSlider } from './tile-slider.hook';
import { TileFace } from './TileFace';

interface ComposedTileProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
  readonly onEdit: () => void;
  readonly onMoveEarlier: (() => void) | null;
  readonly onMoveLater: (() => void) | null;
}

// @FollowsBlueprint organism-presentational
export function ComposedTile({
  component,
  data,
  onEdit,
  onMoveEarlier,
  onMoveLater,
}: ComposedTileProps) {
  const { t } = useTranslation();
  const { nameComponent } = useBoardWording(data);
  const { drawnPosition } = useTileSlider(component, data);
  const title = nameTile(component, nameComponent(component), t('boards.kind.text'));
  return (
    <section
      className={clsx('flex min-w-0 flex-1 flex-col', TILE_TONE_CLASS[selectTileTone(component)])}
    >
      <TileFace
        component={component}
        data={data}
        position={drawnPosition}
        positionNote={null}
        action="edit"
        actionLabel={t('boards.edit', { title })}
        onOpen={onEdit}
      />
      <MoveBar
        earlierLabel={t('boards.move-earlier', { title })}
        laterLabel={t('boards.move-later', { title })}
        onMoveEarlier={onMoveEarlier}
        onMoveLater={onMoveLater}
        onEdit={onEdit}
      />
    </section>
  );
}
