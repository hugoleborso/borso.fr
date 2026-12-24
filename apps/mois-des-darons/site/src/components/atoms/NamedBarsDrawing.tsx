import { clsx } from 'clsx';
import type { FocusableDrawing } from './chart-drawing.types';
import { layoutNamedBars, type NamedBarsPlot } from './named-bars-drawing.utils';
import { ChartCanvas } from './ChartCanvas';
import { ChartTexts } from './ChartTexts';
import { selectSeriesClass } from './series-color.core';
import { selectFadeClass } from './series-focus.core';

// @FollowsBlueprint atom-plain
export function NamedBarsDrawing({ label, focus, ...plot }: NamedBarsPlot & FocusableDrawing) {
  const { size, labelSize } = plot;
  const { bars, texts } = layoutNamedBars(plot);
  return (
    <ChartCanvas
      label={label}
      size={size}
      labelSize={labelSize}
      onTap={focus === null ? undefined : ({ seriesKey }) => focus.onFocus(seriesKey)}
    >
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
