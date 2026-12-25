import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import type { PanelState } from './game-screen.core';
import { type HeldAward, listHeldAwards } from './held-awards.core';

type DetailLabelKey =
  | 'sheet.points'
  | 'sheet.cards'
  | 'sheet.developmentCards'
  | 'sheet.roadLength'
  | 'sheet.knights'
  | 'sheet.settlements'
  | 'sheet.cities'
  | 'sheet.roads'
  | HeldAward['sheetKey'];

export interface DetailCell {
  readonly concept: ShownConcept;
  readonly labelKey: DetailLabelKey;
  readonly value: number;
  readonly isGold?: boolean;
}

// @FollowsBlueprint core-view-projection
export function listDetailCells(panel: PanelState): DetailCell[] {
  return [
    {
      concept: 'marker.victory-point',
      labelKey: 'sheet.points',
      value: panel.points,
      isGold: true,
    },
    { concept: 'marker.hand', labelKey: 'sheet.cards', value: panel.handCount },
    {
      concept: 'action.buy-development-card',
      labelKey: 'sheet.developmentCards',
      value: panel.developmentCardCount,
    },
    { concept: 'marker.road-length', labelKey: 'sheet.roadLength', value: panel.roadLength },
    { concept: 'development-card.knight', labelKey: 'sheet.knights', value: panel.playedKnights },
    {
      concept: 'action.place-settlement',
      labelKey: 'sheet.settlements',
      value: panel.supply.settlements,
    },
    { concept: 'action.place-city', labelKey: 'sheet.cities', value: panel.supply.cities },
    { concept: 'action.place-road', labelKey: 'sheet.roads', value: panel.supply.roads },
    ...listHeldAwards(panel).map(({ concept, sheetKey, points }) => ({
      concept,
      labelKey: sheetKey,
      value: points,
      isGold: true,
    })),
  ];
}
