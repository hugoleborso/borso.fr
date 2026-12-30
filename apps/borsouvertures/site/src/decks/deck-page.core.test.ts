import { describe, expect, it } from 'vitest';
import { buildExampleDeck, buildNameDeck } from './deck.test-utils';
import { describeDeckPage, type DeckPageFacts } from './deck-page.core';

const DECK = buildExampleDeck();

function describePage(overrides: Partial<DeckPageFacts> = {}) {
  return describeDeckPage({
    deck: DECK,
    progress: { cardIds: ['trap:a'] },
    game: { deckId: null },
    shownSection: 'lines',
    ...overrides,
  });
}

// @FollowsBlueprint test-pure-unit
describe('describeDeckPage', () => {
  it('opens a deck of lines on its three sections', () => {
    expect(describePage()).toEqual({
      body: 'sections',
      sections: ['lines', 'traps', 'play'],
      hasTraps: true,
    });
  });

  it('leaves out the traps of a deck that has none', () => {
    expect(describePage({ progress: { cardIds: [] } })).toMatchObject({
      sections: ['lines', 'play'],
      hasTraps: false,
    });
  });

  it('shows the cards alone for a deck without a line', () => {
    expect(describePage({ deck: buildNameDeck([]) }).body).toBe('cards');
  });

  it('shows the game under way against this deck, in the section where it is played', () => {
    const game = { deckId: DECK.id };
    expect(describePage({ game, shownSection: 'play' }).body).toBe('game');
    expect(describePage({ game, shownSection: 'lines' }).body).toBe('sections');
    expect(describePage({ game: { deckId: 'other' }, shownSection: 'play' }).body).toBe('sections');
  });
});
