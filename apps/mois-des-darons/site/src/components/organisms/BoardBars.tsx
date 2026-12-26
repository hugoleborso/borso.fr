/** @Feature boards */

import { useMemo } from 'react';
import {
  type BoardSeries,
  composeSeriesFrame,
  readSeries,
  selectChartAbsence,
} from '../../lib/board-data/board-series.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { ColumnsDrawing } from '../atoms/ColumnsDrawing';
import { NamedBarsDrawing } from '../atoms/NamedBarsDrawing';
import { PlotNote } from '../atoms/PlotNote';
import { ChartFrame } from '../molecules/ChartFrame';
import { hasOrderedCategories, listBarsLegend, listChartSeries } from './board-chart.core';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardBars({ component, data, position, focus }: DrawingProps<'bars'>) {
  const wording = useBoardWording(data);
  const frame = useMemo(() => composeSeriesFrame(component, data), [component, data]);
  const absence = selectChartAbsence(component, frame.groups, data);
  if (absence !== null) return <PlotNote>{wording.writeAbsence(absence)}</PlotNote>;

  const { x, y, color } = component;
  const series = readSeries(component, frame, data, position);
  const Drawing = hasOrderedCategories(x) ? ColumnsDrawing : NamedBarsDrawing;
  const plot = {
    label: wording.nameComponent(component),
    categories: frame.categories.map((key) => ({ key, names: wording.listCategoryNames(x, key) })),
    series: listChartSeries(series),
    seriesByPosition: frame.seriesByPosition.map(listChartSeries),
    top: frame.top,
    focus: color === null ? null : focus,
    writeValue: (value: number) => wording.writeFigure(y, value),
    writeRest: wording.writeRest,
  };
  const listLegend = (read: readonly BoardSeries[]) =>
    focus === null ? listBarsLegend(component, read, wording.nameGroup) : [];
  return (
    <ChartFrame
      legend={{
        shape: 'wide',
        entries: listLegend(series),
        entriesByPosition: frame.seriesByPosition.map(listLegend),
        writeRest: wording.writeRest,
      }}
      drawPlot={(size, labelSize) => <Drawing {...plot} size={size} labelSize={labelSize} />}
    />
  );
}
