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
      {swatches.map(({ heatStep, ...box }) => (
        <rect key={heatStep} {...box} className={clsx('fill-current', selectHeatClass(heatStep))} />
      ))}
      <ChartTexts texts={texts} />
    </g>
  );
}
