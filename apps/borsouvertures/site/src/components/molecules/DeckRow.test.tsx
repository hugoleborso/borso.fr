// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '@/i18n/i18n';
import type { BuiltDeck } from '@/decks/deck.utils';
import { DailyCounts } from './DailyCounts';
import { DeckRow } from './DeckRow';

const DECK: BuiltDeck = {
  id: 'invented',
  nameKey: 'decks.my-lines',
  side: 'black',
  lines: [],
  cards: [],
  ideas: [],
};

function showDeck(cardCount: number, newCount: number): void {
  render(
    <DeckRow
      deck={DECK}
      progress={{ deckId: DECK.id, cardCount, dueCount: 0, newCount, sessionCardIds: [] }}
      retention={{ deckId: DECK.id, kind: 'empty', percent: 0, reviews: 0, recalled: 0 }}
      boardStyle="veillee"
      onOpen={vi.fn()}
    />,
  );
}

afterEach(async () => {
  await act(() => i18next.changeLanguage('en'));
});

// @FollowsBlueprint test-component-render
describe('the counts of a deck', () => {
  it.each([
    ['fr', 1, 1, 'Noirs · 1 carte · 0 à revoir · 1 nouvelle'],
    ['fr', 91, 3, 'Noirs · 91 cartes · 0 à revoir · 3 nouvelles'],
    ['fr', 91, 0, 'Noirs · 91 cartes · 0 à revoir'],
    ['en', 1, 1, 'Black · 1 card · 0 due · 1 new'],
    ['en', 91, 0, 'Black · 91 cards · 0 due'],
  ])('agree in %s for %i cards and %i new', async (language, cardCount, newCount, counts) => {
    await act(() => i18next.changeLanguage(language));
    showDeck(cardCount, newCount);
    expect(screen.queryByText(counts)).not.toBeNull();
  });

  it.each([
    [1, 'nouvelle'],
    [2, 'nouvelles'],
  ])('agree in the review of the day for %i new', async (newCount, label) => {
    await act(() => i18next.changeLanguage('fr'));
    render(<DailyCounts dueCount={0} newCount={newCount} />);
    expect(screen.queryByText(label)).not.toBeNull();
  });
});
