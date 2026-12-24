/** @Feature boards */

import { useMemo } from 'react';
import {
  type BoardSeries,
  composeSeriesFrame,
  readSeries,
  selectChartAbsence,
} from '../../lib/board-data/board-series.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { LinesDrawing } from '../atoms/LinesDrawing';
import { PlotNote } from '../atoms/PlotNote';
import { ChartFrame } from '../molecules/ChartFrame';
import { listChartSeries, listLinesLegend } from './board-chart.core';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardLines({ component, data, position, focus }: DrawingProps<'line'>) {
  const wording = useBoardWording(data);
  const frame = useMemo(() => composeSeriesFrame(component, data), [component, data]);
  const absence = selectChartAbsence(component, frame.groups, data);
  if (absence !== null) return <PlotNote>{wording.writeAbsence(absence)}</PlotNote>;

  const { x, y, color } = component;
  const series = readSeries(component, frame, data, position);
  const writeValue = (value: number) => wording.writeFigure(y, value);
  const listLegend = (read: readonly BoardSeries[]) =>
    focus === null ? listLinesLegend(component, read, wording.nameGroup, writeValue) : [];
  return (
    <ChartFrame
      legend={{
        shape: 'wide',
        entries: listLegend(series),
        entriesByPosition: frame.seriesByPosition.map(listLegend),
        writeRest: wording.writeRest,
      }}
      drawPlot={(size, labelSize) => (
        <LinesDrawing
          label={wording.nameComponent(component)}
          focus={color === null ? null : focus}
          size={size}
          labelSize={labelSize}
          categories={frame.categories.map((key) => ({
            key,
            names: wording.listCategoryNames(x, key),
          }))}
          series={listChartSeries(series)}
          top={frame.top}
          writeValue={writeValue}
        />
      )}
    />
  );
}
