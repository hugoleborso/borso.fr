import { clsx } from 'clsx';
import type { ElementSize } from '../../lib/element-size.core';
import { centerBaseline } from './chart-labels.utils';
import { ChartCanvas } from './ChartCanvas';
import type { FocusableDrawing } from './chart-drawing.types';
import { selectSeriesClass } from './series-color.core';
import { selectFadeClass } from './series-focus.core';
import { type ChartShare, layoutShares } from './shares-drawing.utils';

interface SharesDrawingProps extends FocusableDrawing {
  readonly size: ElementSize;
  readonly shares: readonly ChartShare[];
  readonly total: string;
}

// @FollowsBlueprint atom-plain
export function SharesDrawing({ label, focus, size, shares, total }: SharesDrawingProps) {
  const { shares: placed, middle, totalSize } = layoutShares(shares, size, total);
  return (
    <ChartCanvas
      label={label}
      size={size}
      onTap={focus === null ? undefined : ({ seriesKey }) => focus.onFocus(seriesKey)}
    >
      {placed.map(({ key, color, path }) => (
        <path
          key={key}
          d={path}
          data-series={color}
          className={clsx(
            'fill-current stroke-paper stroke-2',
            selectSeriesClass(color),
            selectFadeClass(focus, color),
          )}
        />
      ))}
      {totalSize === null ? null : (
        <text
          x={middle.x}
          y={centerBaseline(middle.y, totalSize)}
          textAnchor="middle"
          fontSize={totalSize}
          className="fill-ink font-display"
        >
          {total}
        </text>
      )}
    </ChartCanvas>
  );
}
