export type HeatStep = 'none' | 'faint' | 'light' | 'medium' | 'strong' | 'darkest';

const STEPS_BELOW_THE_HIGHEST = [
  { heatStep: 'none', highestShare: 0 },
  { heatStep: 'faint', highestShare: 0.2 },
  { heatStep: 'light', highestShare: 0.4 },
  { heatStep: 'medium', highestShare: 0.6 },
  { heatStep: 'strong', highestShare: 0.8 },
] as const satisfies readonly { readonly heatStep: HeatStep; readonly highestShare: number }[];

export const HEAT_STEPS: readonly HeatStep[] = [
  ...STEPS_BELOW_THE_HIGHEST.map(({ heatStep }) => heatStep),
  'darkest',
];

// @FollowsBlueprint core-decision
export function selectHeatStep(value: number, highest: number): HeatStep {
  const share = value / Math.max(highest, 1);
  return (
    STEPS_BELOW_THE_HIGHEST.find(({ highestShare }) => share <= highestShare)?.heatStep ?? 'darkest'
  );
}
