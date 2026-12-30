import { type DeckGameSnapshot, isDeckGameOn } from '@/opponent/deck-game-machine.utils';
import type { DeckProgress } from '@/review/daily-plan.core';
import type { BuiltDeck } from './deck.utils';

const DECK_SECTIONS = ['lines', 'traps', 'play'] as const;

export type DeckSection = (typeof DECK_SECTIONS)[number];

export interface DeckPageFacts {
  deck: Pick<BuiltDeck, 'id' | 'lines'>;
  progress: Pick<DeckProgress, 'cardIds'>;
  game: Pick<DeckGameSnapshot, 'deckId'>;
  shownSection: DeckSection;
}

export interface DeckPageView {
  body: 'cards' | 'game' | 'sections';
  sections: DeckSection[];
  hasTraps: boolean;
}

function selectBody({ deck, game, shownSection }: DeckPageFacts): DeckPageView['body'] {
  if (deck.lines.length === 0) return 'cards';
  return shownSection === 'play' && isDeckGameOn(game, deck.id) ? 'game' : 'sections';
}

// @FollowsBlueprint core-view-projection
export function describeDeckPage(facts: DeckPageFacts): DeckPageView {
  const hasTraps = facts.progress.cardIds.length > 0;
  return {
    body: selectBody(facts),
    sections: DECK_SECTIONS.filter((section) => section !== 'traps' || hasTraps),
    hasTraps,
  };
}
