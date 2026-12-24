import { clsx } from 'clsx';
import type { SeriesPlot } from './chart-drawing.types';
import { layoutColumns } from './columns-drawing.utils';
import { selectSeriesClass } from './series-color.core';

// @FollowsBlueprint atom-plain
export function ColumnsDrawing({ label, ...plot }: SeriesPlot & { readonly label: string }) {
  const { size, labelSize } = plot;
  const { left, baseline, ticks, bars, texts } = layoutColumns(plot);
  return (
    <svg role="img" aria-label={label} width={size.width} height={size.height} fontSize={labelSize}>
      {ticks.map(({ value, y }) => (
        <path key={value} d={`M${left} ${y}H${size.width}`} className="stroke-line" />
      ))}
      <path d={`M${left} ${baseline}H${size.width}`} className="stroke-ink" />
      {bars.map(({ key, color, ...box }) => (
        <rect key={key} {...box} className={clsx('fill-current', selectSeriesClass(color))} />
      ))}
      {texts.map(({ key, text, x, y, anchor, tone }) => (
        <text
          key={key}
          x={x}
          y={y}
          textAnchor={anchor}
          className={tone === 'value' ? 'fill-ink font-bold' : 'fill-ink-soft'}
        >
          {text}
        </text>
      ))}
    </svg>
  );
}
