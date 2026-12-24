import { POINTS_PER_AWARD } from '@domain/rules/victory.core';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import type { PanelState } from './game-screen.core';

export type AwardHolder = Pick<PanelState, 'hasLongestRoad' | 'hasLargestArmy' | 'merchantPoints'>;

export interface HeldAward {
  readonly concept: ShownConcept;
  readonly nameKey: 'award.longest-road' | 'award.largest-army' | 'award.merchant';
  readonly sheetKey: 'sheet.longestRoad' | 'sheet.largestArmy' | 'sheet.merchant';
  readonly points: number;
}

const LONGEST_ROAD: HeldAward = {
  concept: 'award.longest-road',
  nameKey: 'award.longest-road',
  sheetKey: 'sheet.longestRoad',
  points: POINTS_PER_AWARD,
};

const LARGEST_ARMY: HeldAward = {
  concept: 'award.largest-army',
  nameKey: 'award.largest-army',
  sheetKey: 'sheet.largestArmy',
  points: POINTS_PER_AWARD,
};

// @FollowsBlueprint core-view-projection
export function listHeldAwards(panel: AwardHolder | null): HeldAward[] {
  if (panel === null) return [];
  const merchant: HeldAward = {
    concept: 'marker.merchant',
    nameKey: 'award.merchant',
    sheetKey: 'sheet.merchant',
    points: panel.merchantPoints,
  };
  return [
    ...(panel.hasLongestRoad ? [LONGEST_ROAD] : []),
    ...(panel.hasLargestArmy ? [LARGEST_ARMY] : []),
    ...(panel.merchantPoints > 0 ? [merchant] : []),
  ];
}
