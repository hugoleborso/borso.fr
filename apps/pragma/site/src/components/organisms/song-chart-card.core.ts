/** @Feature songs */

import { hasChosenChart, isChordTextKind } from '../../routes/catalog/chart-kind.utils';
import { canMoveChartCard } from '../../routes/catalog/song-chart-cards.core';

export const MOVE_UP = -1;
export const MOVE_DOWN = 1;

export interface ChartCardFacts {
  readonly chartKind: Parameters<typeof isChordTextKind>[0];
  readonly index: number;
  readonly cardCount: number;
  readonly isReadingPdf: boolean;
  readonly isUploading: boolean;
}

export interface ChartCardView {
  readonly isBusy: boolean;
  readonly isChartChosen: boolean;
  readonly isChordText: boolean;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeChartCard(facts: ChartCardFacts): ChartCardView {
  return {
    isBusy: facts.isReadingPdf || facts.isUploading,
    isChartChosen: hasChosenChart(facts.chartKind),
    isChordText: isChordTextKind(facts.chartKind),
    canMoveUp: canMoveChartCard(facts.index, facts.cardCount, MOVE_UP),
    canMoveDown: canMoveChartCard(facts.index, facts.cardCount, MOVE_DOWN),
  };
}
