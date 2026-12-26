/** @Feature boards */

import { ChartSettings } from './ChartSettings';
import type { ComponentPanelProps } from './component-panel.types';
import { LightSettings } from './LightSettings';
import { TextSettings } from './TextSettings';

// @FollowsBlueprint organism-presentational
export function ComponentDataPanel({ component, ...panel }: ComponentPanelProps) {
  if (component.kind === 'text') return <TextSettings {...panel} component={component} />;
  if (component.kind !== 'light') return <ChartSettings {...panel} component={component} />;
  return (
    <>
      <ChartSettings {...panel} component={component} />
      <LightSettings {...panel} component={component} />
    </>
  );
}
