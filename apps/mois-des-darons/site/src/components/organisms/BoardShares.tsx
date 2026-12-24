/** @Feature boards */

import { listShareGroups, readShares } from '../../lib/board-data/board-series.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { PlotNote } from '../atoms/PlotNote';
import { SharesDrawing } from '../atoms/SharesDrawing';
import { ChartFrame } from '../molecules/ChartFrame';
import { addUpShares, listChartShares, listSharesLegend } from './board-chart.core';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardShares({ component, data, position }: DrawingProps<'shares'>) {
  const wording = useBoardWording(data);
  const groups = listShareGroups(component, data);
  const shares = readShares(component, groups, data, position);
  const total = addUpShares(shares);
  if (total === 0) return <PlotNote>{wording.writeAbsence('no-success')}</PlotNote>;

  return (
    <ChartFrame
      legend={{
        shape: 'round',
        entries: listSharesLegend(shares, (group) => wording.nameGroup(component.by, group)),
        writeRest: wording.writeRest,
      }}
      drawPlot={(size) => (
        <SharesDrawing
          label={wording.nameComponent(component)}
          size={size}
          shares={listChartShares(shares)}
          total={wording.writeFigure(component.measure, total)}
        />
      )}
    />
  );
}
