/** @Feature boards */

import {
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
export function BoardBars({ component, data, position }: DrawingProps<'bars'>) {
  const wording = useBoardWording(data);
  const frame = composeSeriesFrame(component, data);
  const absence = selectChartAbsence(component, frame.groups, data);
  if (absence !== null) return <PlotNote>{wording.writeAbsence(absence)}</PlotNote>;

  const { x, y } = component;
  const Drawing = hasOrderedCategories(x) ? ColumnsDrawing : NamedBarsDrawing;
  const plot = {
    label: wording.nameComponent(component),
    categories: frame.categories.map((key) => ({ key, names: wording.listCategoryNames(x, key) })),
    series: listChartSeries(readSeries(component, frame, data, position)),
    top: frame.top,
    writeValue: (value: number) => wording.writeFigure(y, value),
    writeRest: wording.writeRest,
  };
  const legendEntries = listBarsLegend(component, frame.groups, wording.nameGroup);
  return (
    <ChartFrame
      legend={{ shape: 'wide', entries: legendEntries, writeRest: wording.writeRest }}
      drawPlot={(size, labelSize) => <Drawing {...plot} size={size} labelSize={labelSize} />}
    />
  );
}
