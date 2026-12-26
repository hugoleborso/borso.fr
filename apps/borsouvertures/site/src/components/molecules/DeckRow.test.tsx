// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '@/i18n/i18n';
import { buildNameDeck, EXAMPLE_NAME_CARD, EXAMPLE_TRAP_CARD } from '@/decks/deck.test-utils';
import type { BuiltDeck } from '@/decks/deck.utils';
import type { DeckProgress } from '@/review/daily-plan.core';
import type { LineProgress } from '@/review/line-progress.core';
import { DailyCounts } from './DailyCounts';
import { DeckRow } from './DeckRow';

const DECK: BuiltDeck = {
  id: 'invented',
  nameKey: 'decks.my-lines',
  side: 'black',
  lines: [],
  cards: [EXAMPLE_TRAP_CARD],
  ideas: [],
};

function showDeck(progress: Partial<DeckProgress>, deck = DECK): void {
  render(
    <DeckRow
      deck={deck}
      progress={{
        deckId: DECK.id,
        lines: [],
        learnedLineCount: 0,
        cardIds: [],
        dueCardIds: [],
        newCardIds: [],
        ...progress,
      }}
      retention={{ deckId: DECK.id, kind: 'empty', percent: 0, reviews: 0, recalled: 0 }}
      boardStyle="veillee"
      onOpen={vi.fn()}
    />,
  );
}

function listIds(count: number): string[] {
  return Array.from({ length: count }, (_id, index) => `name:${index}`);
}

function listLines(count: number): LineProgress[] {
  return listIds(count).map((lineName) => ({
    deckId: DECK.id,
    lineName,
    isLearned: false,
    dueCardIds: [],
    askedFromDay: null,
    lastPlayedAt: '',
  }));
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
    showDeck({ cardIds: listIds(cardCount), newCardIds: listIds(newCount) });
    expect(screen.queryByText(counts)).not.toBeNull();
  });

  it.each([
    ['fr', '25 cartes · 0 à revoir · 3 nouvelles'],
    ['en', '25 cards · 0 due · 3 new'],
  ])('tell no side in %s on a deck that only asks names', async (language, counts) => {
    await act(() => i18next.changeLanguage(language));
    const names = buildNameDeck([EXAMPLE_NAME_CARD]);
    showDeck({ cardIds: listIds(25), newCardIds: listIds(3) }, names);
    expect(screen.queryByText(counts)).not.toBeNull();
  });

  it.each([
    ['fr', 0, 1, 'Noirs · 0 / 1 apprise'],
    ['fr', 3, 13, 'Noirs · 3 / 13 apprises'],
    ['en', 3, 13, 'Black · 3 / 13 learned'],
  ])('say in %s that %i lines of %i are learned', async (language, learned, total, counts) => {
    await act(() => i18next.changeLanguage(language));
    showDeck({ lines: listLines(total), learnedLineCount: learned });
    expect(screen.queryByText(counts)).not.toBeNull();
  });

  it.each([
    [1, 'ligne', 'carte'],
    [2, 'lignes', 'cartes'],
  ])('agree in the review of the day for %i of each', async (count, lines, cards) => {
    await act(() => i18next.changeLanguage('fr'));
    render(<DailyCounts lineCount={count} cardCount={count} />);
    expect(screen.queryByText(lines)).not.toBeNull();
    expect(screen.queryByText(cards)).not.toBeNull();
  });
});
