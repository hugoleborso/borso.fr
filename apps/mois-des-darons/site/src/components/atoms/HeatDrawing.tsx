import { clsx } from 'clsx';
import type { CrossingPlot } from './chart-drawing.types';
import { ChartTexts } from './ChartTexts';
import { selectHeatClass } from './heat-class.core';
import { layoutHeat } from './heat-drawing.utils';
import { HeatKey } from './HeatKey';

// @FollowsBlueprint atom-plain
export function HeatDrawing({ label, ...plot }: CrossingPlot & { readonly label: string }) {
  const { size, labelSize } = plot;
  const { cells, ticks, texts, heatKey } = layoutHeat(plot);
  return (
    <svg role="img" aria-label={label} width={size.width} height={size.height} fontSize={labelSize}>
      {cells.map(({ key, heatStep, ...box }) => (
        <rect key={key} {...box} className={clsx('fill-current', selectHeatClass(heatStep))} />
      ))}
      {ticks.map(({ key, x, from, to }) => (
        <path key={key} d={`M${x} ${from}V${to}`} className="stroke-ink-faint" />
      ))}
      <ChartTexts texts={texts} />
      {heatKey === null ? null : <HeatKey layout={heatKey} />}
    </svg>
  );
}
