/** @Feature boards */

import { useMemo } from 'react';
import {
  type BoardShare,
  composeSharesFrame,
  readShares,
} from '../../lib/board-data/board-series.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { PlotNote } from '../atoms/PlotNote';
import { SharesDrawing } from '../atoms/SharesDrawing';
import { ChartFrame } from '../molecules/ChartFrame';
import { addUpShares, listChartShares, listSharesLegend } from './board-chart.core';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardShares({ component, data, position, focus }: DrawingProps<'shares'>) {
  const wording = useBoardWording(data);
  const { groups, sharesByPosition } = useMemo(
    () => composeSharesFrame(component, data),
    [component, data],
  );
  const shares = readShares(component, groups, data, position);
  const total = addUpShares(shares);
  if (total === 0) return <PlotNote>{wording.writeAbsence('no-success')}</PlotNote>;

  const listLegend = (read: readonly BoardShare[]) =>
    focus === null ? listSharesLegend(read, (group) => wording.nameGroup(component.by, group)) : [];
  return (
    <ChartFrame
      legend={{
        shape: 'round',
        entries: listLegend(shares),
        entriesByPosition: sharesByPosition.map(listLegend),
        writeRest: wording.writeRest,
      }}
      drawPlot={(size) => (
        <SharesDrawing
          label={wording.nameComponent(component)}
          focus={focus}
          size={size}
          shares={listChartShares(shares)}
          total={wording.writeFigure(component.measure, total)}
        />
      )}
    />
  );
}
