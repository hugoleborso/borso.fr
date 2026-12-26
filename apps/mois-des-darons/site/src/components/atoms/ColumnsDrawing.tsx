import { clsx } from 'clsx';
import type { FocusableDrawing, SeriesPlot } from './chart-drawing.types';
import { layoutColumns } from './columns-drawing.utils';
import { ChartCanvas } from './ChartCanvas';
import { ChartTexts } from './ChartTexts';
import { selectSeriesClass } from './series-color.core';
import { selectFadeClass } from './series-focus.core';

// @FollowsBlueprint atom-plain
export function ColumnsDrawing({ label, focus, ...plot }: SeriesPlot & FocusableDrawing) {
  const { size, labelSize } = plot;
  const { left, baseline, ticks, bars, texts } = layoutColumns(plot);
  return (
    <ChartCanvas
      label={label}
      size={size}
      labelSize={labelSize}
      onTap={focus === null ? undefined : ({ seriesKey }) => focus.onFocus(seriesKey)}
    >
      {ticks.map(({ value, y }) => (
        <path key={value} d={`M${left} ${y}H${size.width}`} className="stroke-line" />
      ))}
      <path d={`M${left} ${baseline}H${size.width}`} className="stroke-ink" />
      {bars.map(({ key, color, ...box }) => (
        <rect
          key={key}
          {...box}
          data-series={color}
          className={clsx('fill-current', selectSeriesClass(color), selectFadeClass(focus, color))}
        />
      ))}
      <ChartTexts texts={texts} />
    </ChartCanvas>
  );
}
