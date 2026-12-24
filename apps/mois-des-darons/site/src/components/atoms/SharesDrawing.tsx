import { clsx } from 'clsx';
import type { ElementSize } from '../../lib/element-size.core';
import { centerBaseline } from './chart-labels.utils';
import { selectSeriesClass } from './series-color.core';
import { type ChartShare, layoutShares } from './shares-drawing.utils';

interface SharesDrawingProps {
  readonly label: string;
  readonly size: ElementSize;
  readonly shares: readonly ChartShare[];
  readonly total: string;
}

// @FollowsBlueprint atom-plain
export function SharesDrawing({ label, size, shares, total }: SharesDrawingProps) {
  const { shares: placed, middle, totalSize } = layoutShares(shares, size, total);
  return (
    <svg role="img" aria-label={label} width={size.width} height={size.height}>
      {placed.map(({ key, color, path }) => (
        <path
          key={key}
          d={path}
          className={clsx('fill-current stroke-paper stroke-2', selectSeriesClass(color))}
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
    </svg>
  );
}
