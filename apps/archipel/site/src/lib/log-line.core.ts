import type { PlayerColour } from '@domain/game-settings.types';
import { listShownCards, type LogPart } from './log-entries.core';

export interface LogSeat {
  readonly name: string;
  readonly colour: PlayerColour;
  readonly isBot: boolean;
}

const MOST_DRAWN_COPIES = 2;
const MOST_CARDS_IN_ONE_LINE = 3;

export function countDrawnCopies(count: number): number {
  return count > MOST_DRAWN_COPIES ? 1 : count;
}

function measurePart(part: LogPart): number {
  if (part.kind !== 'cards' && part.kind !== 'gain') return 0;
  const cards = part.kind === 'cards' ? listShownCards(part.cards) : part.cards;
  const drawn = cards.reduce((total, { count }) => total + countDrawnCopies(count), 0);
  return part.kind === 'gain' && part.seat !== null ? drawn + 1 : drawn;
}

// @FollowsBlueprint core-decision
export function isLineCrowded(parts: readonly LogPart[]): boolean {
  return parts.reduce((total, part) => total + measurePart(part), 0) > MOST_CARDS_IN_ONE_LINE;
}
