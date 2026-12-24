/** @Feature boards */

import type { Dimension } from '@domain/board.types';
import { type ReactNode, useMemo } from 'react';
import { composeCrossingFrame, readCrossing } from '../../lib/board-data/board-crossing.core';
import { selectChartAbsence } from '../../lib/board-data/board-series.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import type { CrossingPlot } from '../atoms/chart-drawing.types';
import { PlotNote } from '../atoms/PlotNote';
import { ChartFrame } from '../molecules/ChartFrame';
import { hasOrderedCategories } from './board-chart.core';
import type { DrawingProps } from './board-drawing.types';

interface BoardCrossingProps extends DrawingProps<'heat' | 'bars-3d'> {
  readonly drawCrossing: (plot: CrossingPlot, label: string) => ReactNode;
}

// @FollowsBlueprint organism-presentational
export function BoardCrossing({ component, data, position, drawCrossing }: BoardCrossingProps) {
  const wording = useBoardWording(data);
  const frame = useMemo(() => composeCrossingFrame(component, data), [component, data]);
  const absence = selectChartAbsence(component, frame.columns, data);
  if (absence !== null) return <PlotNote>{wording.writeAbsence(absence)}</PlotNote>;

  const { writeRest } = wording;
  const composeAxis = (dimension: Dimension, keys: readonly string[]) => ({
    isOrdered: hasOrderedCategories(dimension),
    categories: keys.map((key) => ({ key, names: wording.listCategoryNames(dimension, key) })),
  });
  const plot = {
    columns: composeAxis(component.x, frame.columns),
    rows: composeAxis(component.y, frame.rows),
    values: readCrossing(component, frame, data, position),
    top: frame.top,
    writeValue: (value: number) => wording.writeFigure(component.measure, value),
    writeRest,
  };
  const label = wording.nameComponent(component);
  return (
    <ChartFrame
      legend={{ shape: 'wide', entries: [], entriesByPosition: [], writeRest }}
      drawPlot={(size, labelSize) => drawCrossing({ ...plot, size, labelSize }, label)}
    />
  );
}
