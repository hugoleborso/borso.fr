/** @Feature boards */

import { readFigure } from '../../lib/board-data/board-reading.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { FittedFigure } from '../atoms/FittedFigure';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardFigure({ component, data, position }: DrawingProps<'number'>) {
  const { writeFigure } = useBoardWording(data);
  return (
    <FittedFigure>
      {writeFigure(component.measure, readFigure(component, data, position))}
    </FittedFigure>
  );
}
