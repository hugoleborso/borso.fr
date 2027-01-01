import { clsx } from 'clsx';
import type { FocusableDrawing, SeriesPlot } from './chart-drawing.types';
import { findTappedLine, layoutLines } from './lines-drawing.utils';
import { ChartCanvas } from './ChartCanvas';
import { ChartTexts } from './ChartTexts';
import { selectSeriesClass } from './series-color.core';
import { selectFadeClass } from './series-focus.core';

const END_RADIUS = 4;

// @FollowsBlueprint atom-plain
export function LinesDrawing({ label, focus, ...plot }: SeriesPlot & FocusableDrawing) {
  const { size, labelSize } = plot;
  const { left, baseline, ticks, lines, texts } = layoutLines(plot);
  return (
    <ChartCanvas
      label={label}
      size={size}
      labelSize={labelSize}
      onTap={focus === null ? undefined : (tap) => focus.onFocus(findTappedLine(lines, tap))}
    >
      {ticks.map(({ value, y }) => (
        <path key={value} d={`M${left} ${y}H${size.width}`} className="stroke-line" />
      ))}
      <path d={`M${left} ${baseline}H${size.width}`} className="stroke-ink" />
      {[...lines].reverse().map(({ key, color, points, end }) => (
        <g key={key} className={clsx(selectSeriesClass(color), selectFadeClass(focus, key))}>
          <polyline
            points={points}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="stroke-current stroke-[2.5]"
          />
          <circle
            cx={end.x}
            cy={end.y}
            r={END_RADIUS}
            className="fill-current stroke-paper stroke-2"
          />
        </g>
      ))}
      <ChartTexts texts={texts} />
    </ChartCanvas>
  );
}
