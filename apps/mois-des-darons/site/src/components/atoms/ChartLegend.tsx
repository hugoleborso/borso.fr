import { clsx } from 'clsx';
import type { LegendLayout } from './chart-legend.utils';
import { selectSeriesClass } from './series-color.core';

interface ChartLegendProps {
  readonly layout: LegendLayout;
  readonly labelSize: number;
  readonly writeRest: (count: number) => string;
}

// @FollowsBlueprint atom-plain
export function ChartLegend({ layout, labelSize, writeRest }: ChartLegendProps) {
  const { legend, columns, rows, shown, restCount, lineHeight } = layout;
  const isWhole = restCount === 0;
  return (
    <ul
      className="grid shrink-0 content-center gap-x-3 leading-none"
      style={{
        fontSize: labelSize,
        width: legend.width,
        height: legend.height,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, ${lineHeight}px)`,
      }}
    >
      {shown.map(({ key, name, color, value }) => (
        <li key={key} className="flex min-w-0 items-center gap-1.5">
          <span className={clsx('size-2.5 shrink-0 bg-current', selectSeriesClass(color))} />
          <span className="min-w-0 truncate leading-tight">{name}</span>
          {value === null ? null : (
            <span className="ml-auto pl-2 font-bold tabular-nums">{value}</span>
          )}
        </li>
      ))}
      {isWhole ? null : (
        <li className="flex min-w-0 items-center text-ink-mute">{writeRest(restCount)}</li>
      )}
    </ul>
  );
}
