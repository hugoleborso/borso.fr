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
  readonly isBuiltCrowded: boolean;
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
  isBuiltCrowded: false,
  points: null,
  isCounted: false,
};

export const BUILT_CONCEPTS: Readonly<Record<BuiltPiece, ShownConcept>> = {
  ...BUILD_CONCEPTS,
  improvement: 'action.improve-city',
};

const MOST_LARGE_PIECES = 4;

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
    isBuiltCrowded: summary.built.length > MOST_LARGE_PIECES,
    points: summary.points,
    isCounted: true,
  };
}

export interface KeptAbsence {
  readonly summary: AbsenceSummary | null;
  readonly isAnswered: boolean;
}

export const NO_ABSENCE_KEPT: KeptAbsence = { summary: null, isAnswered: false };

// @FollowsBlueprint core-client-state-machine
export function keepAbsence(
  kept: KeptAbsence,
  current: AbsenceSummary | null,
  isAway: boolean,
): KeptAbsence {
  if (!isAway) return kept.isAnswered ? NO_ABSENCE_KEPT : kept;
  const isNews = current !== null && current !== kept.summary;
  return isNews ? { summary: current, isAnswered: false } : kept;
}

export function answerAbsence(kept: KeptAbsence, isAway: boolean): KeptAbsence {
  return isAway ? { ...kept, isAnswered: true } : NO_ABSENCE_KEPT;
}
