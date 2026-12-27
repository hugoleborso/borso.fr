import type { HandCardCounts } from '@domain/board/board.types';
import type { DicePair } from '@domain/dice.types';
import type { TakeoverReason } from '@domain/game-state.types';
import type { AbsenceSummary, BuiltPiece } from '@domain/views/live-message.types';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import { BUILD_CONCEPTS } from './build-choices.core';
import { listShownCards } from './log-entries.core';

export interface ShownAbsence {
  readonly turns: number | null;
  readonly reason: TakeoverReason | null;
  readonly dice: DicePair | null;
  readonly received: HandCardCounts | null;
  readonly stolen: HandCardCounts | null;
  readonly built: AbsenceSummary['built'] | null;
  readonly points: AbsenceSummary['points'] | null;
  readonly isCounted: boolean;
}

const NOTHING_KNOWN: ShownAbsence = {
  turns: null,
  reason: null,
  dice: null,
  received: null,
  stolen: null,
  built: null,
  points: null,
  isCounted: false,
};

export const BUILT_CONCEPTS: Readonly<Record<BuiltPiece, ShownConcept>> = {
  ...BUILD_CONCEPTS,
  improvement: 'action.improve-city',
};

function hideNoCards(cards: HandCardCounts): HandCardCounts | null {
  return listShownCards(cards).length === 0 ? null : cards;
}

// @FollowsBlueprint core-view-projection
export function projectAbsence(summary: AbsenceSummary | null): ShownAbsence {
  if (summary === null) return NOTHING_KNOWN;
  const received = hideNoCards(summary.received);
  if (summary.turns <= 1) {
    return {
      ...NOTHING_KNOWN,
      reason: summary.reason,
      dice: summary.dice,
      received,
      isCounted: listShownCards(summary.received).some(({ isSeveral }) => isSeveral),
    };
  }
  return {
    turns: summary.turns,
    reason: null,
    dice: null,
    received,
    stolen: hideNoCards(summary.stolen),
    built: summary.built.length === 0 ? null : summary.built,
    points: summary.points,
    isCounted: true,
  };
}
