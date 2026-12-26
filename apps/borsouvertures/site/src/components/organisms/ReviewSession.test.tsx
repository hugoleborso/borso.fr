// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import {
  buildExampleDeck,
  buildNameDeck,
  EXAMPLE_NAME_CARD,
  EXAMPLE_TRAP_CARD,
} from '@/decks/deck.test-utils';
import type { BuiltDeck } from '@/decks/deck.utils';
import { readReviewLogRequest } from '@/review/review-log.store';
import { readSchedulerRequest } from '@/review/scheduler-resource.setup';
import { stubBoardGeometry } from '@/routes/trainer-page.test-utils';
import { ReviewSession } from './ReviewSession';

const TRAP_DECK: BuiltDeck = { ...buildExampleDeck(), cards: [EXAMPLE_TRAP_CARD] };

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubBoardGeometry();
  await Promise.all([readReviewLogRequest(), readSchedulerRequest()]);
});

async function openReview(deck: BuiltDeck): Promise<void> {
  await act(async () => {
    render(<ReviewSession decks={[deck]} deckId={deck.id} skill={null} gameId={null} />);
    await Promise.resolve();
  });
}

// @FollowsBlueprint test-component-render
it('shows the four names of a name card while he looks, then the name and the moves in their place', async () => {
  await openReview(buildNameDeck([EXAMPLE_NAME_CARD]));
  const names = within(screen.getByRole('group', { name: 'Opening names to choose from' }));
  expect(names.getAllByRole('button').map((button) => button.textContent)).toEqual(
    EXAMPLE_NAME_CARD.choices,
  );
  expect(screen.queryByText('1. e4 e5 2. Nc3')).toBeNull();

  await userEvent.click(names.getByRole('button', { name: 'Scotch Game' }));
  expect(screen.queryByRole('group', { name: 'Opening names to choose from' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Scotch Game' })).toBeNull();
  expect(screen.getByText('Vienna Game')).toBeTruthy();
  expect(screen.getByText('1. e4 e5 2. Nc3')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Idea' })).toBeNull();
});

it('names the move of the opponent on a trap card once it is played', async () => {
  await openReview(TRAP_DECK);
  expect(screen.getByText("Opponent's move")).toBeTruthy();
  expect(screen.queryByText(/White played/)).toBeNull();
  await screen.findByText('Punish it');
  expect(screen.getByText('Trap. White played 9. Nxd4')).toBeTruthy();
});
