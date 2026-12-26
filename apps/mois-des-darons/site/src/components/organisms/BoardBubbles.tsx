/** @Feature boards */

import { useMemo } from 'react';
import type { Measure } from '@domain/board.types';
import { composeBubblesFrame, readBubbles } from '../../lib/board-data/board-bubbles.core';
import { selectChartAbsence } from '../../lib/board-data/board-series.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { BubblesDrawing } from '../atoms/BubblesDrawing';
import { PlotNote } from '../atoms/PlotNote';
import { ChartFrame } from '../molecules/ChartFrame';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardBubbles({ component, data, position }: DrawingProps<'bubbles'>) {
  const wording = useBoardWording(data);
  const frame = useMemo(() => composeBubblesFrame(component, data), [component, data]);
  const absence = selectChartAbsence(component, frame.values, data);
  if (absence !== null) return <PlotNote>{wording.writeAbsence(absence)}</PlotNote>;

  const { writeRest } = wording;
  const bubbles = readBubbles(component, frame, data, position).map(({ value, ...bubble }) => ({
    ...bubble,
    key: value,
    names: wording.listCategoryNames(component.by, value),
  }));
  const composeAxis = (measure: Measure, top: number) => ({
    title: wording.nameMeasure(measure),
    top,
    writeValue: (value: number) => wording.writeFigure(measure, value),
  });
  return (
    <ChartFrame
      legend={{ shape: 'wide', entries: [], entriesByPosition: [], writeRest }}
      drawPlot={(size, labelSize) => (
        <BubblesDrawing
          label={wording.nameComponent(component)}
          size={size}
          labelSize={labelSize}
          bubbles={bubbles}
          across={composeAxis(component.x, frame.top.x)}
          upward={composeAxis(component.y, frame.top.y)}
          sizeTitle={wording.nameBubbleSize(component.size)}
          topSize={frame.top.size}
          writeRest={writeRest}
        />
      )}
    />
  );
}
