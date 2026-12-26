/** @Feature boards */

import { createElement } from 'react';
import type { ComponentKind, DrawingByKind, DrawingProps } from './board-drawing.types';
import { BoardBars } from './BoardBars';
import { BoardBars3d } from './BoardBars3d';
import { BoardBubbles } from './BoardBubbles';
import { BoardFigure } from './BoardFigure';
import { BoardHeat } from './BoardHeat';
import { BoardLight } from './BoardLight';
import { BoardLines } from './BoardLines';
import { BoardShares } from './BoardShares';
import { BoardText } from './BoardText';

const DRAWING_BY_KIND: DrawingByKind = {
  text: BoardText,
  number: BoardFigure,
  light: BoardLight,
  shares: BoardShares,
  bars: BoardBars,
  line: BoardLines,
  bubbles: BoardBubbles,
  heat: BoardHeat,
  'bars-3d': BoardBars3d,
};

interface BoardDrawingProps<Kind extends ComponentKind> extends DrawingProps<Kind> {
  readonly kind: Kind;
}

// @FollowsBlueprint organism-table-dispatch
export function BoardDrawing<Kind extends ComponentKind>({
  kind,
  component,
  data,
  position,
  focus,
}: BoardDrawingProps<Kind>) {
  const Drawing: DrawingByKind[Kind] = DRAWING_BY_KIND[kind];
  return createElement<DrawingProps<Kind>>(Drawing, { component, data, position, focus });
}
