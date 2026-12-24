import type { SeriesPlot } from './chart-drawing.types';
import { layoutLines } from './lines-drawing.utils';
import { selectSeriesClass } from './series-color.core';

const END_RADIUS = 4;

// @FollowsBlueprint atom-plain
export function LinesDrawing({ label, ...plot }: SeriesPlot & { readonly label: string }) {
  const { size, labelSize } = plot;
  const { left, baseline, ticks, lines, texts } = layoutLines(plot);
  return (
    <svg role="img" aria-label={label} width={size.width} height={size.height} fontSize={labelSize}>
      {ticks.map(({ value, y }) => (
        <path key={value} d={`M${left} ${y}H${size.width}`} className="stroke-line" />
      ))}
      <path d={`M${left} ${baseline}H${size.width}`} className="stroke-ink" />
      {lines.toReversed().map(({ key, color, points, end }) => (
        <g key={key} className={selectSeriesClass(color)}>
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
