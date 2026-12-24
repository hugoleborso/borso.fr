import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { type ElementSize, hasRoomToDraw } from '../../lib/element-size.core';
import { useElementSize } from '../../lib/element-size.hook';
import { selectLabelSize } from '../atoms/chart-labels.utils';
import { hasLegend, layoutLegend, type LegendRequest } from '../atoms/chart-legend.utils';
import { ChartLegend } from '../atoms/ChartLegend';

interface ChartFrameProps {
  readonly legend: LegendRequest;
  readonly drawPlot: (size: ElementSize, labelSize: number) => ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function ChartFrame({ legend, drawPlot }: ChartFrameProps) {
  const { attach, size } = useElementSize();
  if (!hasRoomToDraw(size)) return <div ref={attach} className="absolute inset-0" />;

  const labelSize = selectLabelSize(size);
  const layout = layoutLegend(size, legend, labelSize);
  const isLegendShown = hasLegend(layout);
  return (
    <div
      ref={attach}
      className={clsx(
        'absolute inset-0 flex justify-between',
        layout.placement === 'under' && 'flex-col',
      )}
    >
      {drawPlot(layout.plot, labelSize)}
      {isLegendShown ? (
        <ChartLegend layout={layout} labelSize={labelSize} writeRest={legend.writeRest} />
      ) : null}
    </div>
  );
}
