import { clsx } from 'clsx';
import { ChartTexts } from './ChartTexts';
import { selectHeatClass } from './heat-class.core';
import type { HeatKeyLayout } from './heat-key.utils';

interface HeatKeyProps {
  readonly layout: HeatKeyLayout;
}

// @FollowsBlueprint atom-plain
export function HeatKey({ layout: { swatches, texts } }: HeatKeyProps) {
  return (
    <g>
      {swatches.map(({ heatStep, x, y, side }) => (
        <rect
          key={heatStep}
          x={x}
          y={y}
          width={side}
          height={side}
          className={clsx('fill-current', selectHeatClass(heatStep))}
        />
      ))}
      <ChartTexts texts={texts} />
    </g>
  );
}
