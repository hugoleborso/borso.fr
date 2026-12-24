/** @Feature boards */

import { createElement } from 'react';
import { EmptyPlot } from '../atoms/EmptyPlot';
import type { ComponentKind, DrawingByKind, DrawingProps } from './board-drawing.types';
import { BoardFigure } from './BoardFigure';
import { BoardLight } from './BoardLight';
import { BoardText } from './BoardText';

const DRAWING_BY_KIND: DrawingByKind = {
  text: BoardText,
  number: BoardFigure,
  light: BoardLight,
  shares: EmptyPlot,
  bars: EmptyPlot,
  line: EmptyPlot,
  bubbles: EmptyPlot,
  heat: EmptyPlot,
  'bars-3d': EmptyPlot,
};

interface BoardDrawingProps<Kind extends ComponentKind> extends DrawingProps<Kind> {
  readonly kind: Kind;
}

// @FollowsBlueprint organism-table-dispatch
export function BoardDrawing<Kind extends ComponentKind>({
  kind,
  component,
  data,
}: BoardDrawingProps<Kind>) {
  const Drawing: DrawingByKind[Kind] = DRAWING_BY_KIND[kind];
  return createElement<DrawingProps<Kind>>(Drawing, { component, data });
}
