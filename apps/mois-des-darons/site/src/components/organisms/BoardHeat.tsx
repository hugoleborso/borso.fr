/** @Feature boards */

import { HeatDrawing } from '../atoms/HeatDrawing';
import type { DrawingProps } from './board-drawing.types';
import { BoardCrossing } from './BoardCrossing';

// @FollowsBlueprint organism-presentational
export function BoardHeat(props: DrawingProps<'heat'>) {
  return (
    <BoardCrossing
      {...props}
      drawCrossing={(plot, label) => <HeatDrawing {...plot} label={label} />}
    />
  );
}
