import { clsx } from 'clsx';
import { layoutNamedBars, type NamedBarsPlot } from './named-bars-drawing.utils';
import { selectSeriesClass } from './series-color.core';

// @FollowsBlueprint atom-plain
export function NamedBarsDrawing({ label, ...plot }: NamedBarsPlot & { readonly label: string }) {
  const { size, labelSize } = plot;
  const { bars, texts } = layoutNamedBars(plot);
  return (
    <svg role="img" aria-label={label} width={size.width} height={size.height} fontSize={labelSize}>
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
