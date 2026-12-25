import type { HeatStep } from '../../lib/heat-step.core';

const CLASS_BY_HEAT: Readonly<Record<HeatStep, string>> = {
  none: 'text-sunk',
  faint: 'text-heat-1',
  light: 'text-heat-2',
  medium: 'text-heat-3',
  strong: 'text-heat-4',
  darkest: 'text-heat-5',
};

// @FollowsBlueprint core-lookup-table
export function selectHeatClass(heatStep: HeatStep): string {
  return CLASS_BY_HEAT[heatStep];
}
