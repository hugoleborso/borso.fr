/** @Feature boards */

import type { BoardComponent } from '@domain/board.types';
import { clsx } from 'clsx';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { selectOpeningPosition } from '../../lib/board-data/board-slider.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { selectTileTone } from './board-tile.core';
import { BoardDrawing } from './BoardDrawing';

const CLASS_BY_TONE = {
  poster: 'bg-ink text-butter',
  paper: 'bg-paper',
} as const;

interface BoardTileProps {
  readonly component: BoardComponent;
  readonly data: BoardData;
}

// @FollowsBlueprint organism-presentational
export function BoardTile({ component, data }: BoardTileProps) {
  const position = selectOpeningPosition(component, data);
  const title = useBoardWording(data).nameComponent(component);
  return (
    <section
      className={clsx(
        'flex min-w-0 flex-1 flex-col overflow-clip gap-1 px-2.5 py-2 lg:gap-2 lg:px-4 lg:py-3',
        CLASS_BY_TONE[selectTileTone(component)],
      )}
    >
      {title === '' ? null : (
        <h2 className="line-clamp-3 shrink-0 text-[0.8125rem] leading-[1.15] font-bold wrap-break-word lg:text-base lg:leading-tight">
          {title}
        </h2>
      )}
      <div className="relative min-h-0 flex-1">
        <BoardDrawing kind={component.kind} component={component} data={data} position={position} />
      </div>
    </section>
  );
}
