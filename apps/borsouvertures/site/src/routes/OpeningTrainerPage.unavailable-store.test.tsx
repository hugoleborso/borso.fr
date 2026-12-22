import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import { openScreen } from '@/navigation/navigation.store';
import { setNewCardsPerDay } from '@/state/appState';
import { buildChoiceStep, buildTrainingCard, say } from '@/training/training-machine.test-utils';
import {
  startDailyReview,
  openApplication,
  playMove,
  pressButton,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  browserTracingIntegration: vi.fn(),
}));

vi.mock('@sentry/react', () => sentry);

vi.mock('@/training/content/content-sources.setup', () => ({
  readEndgameLessonsSourceRequest: vi.fn(),
  readPatternsSourceRequest: vi.fn(),
  readStrategySourceRequest: vi.fn(),
  readWordsSourceRequest: () =>
    Promise.resolve({
      listCards: () => [
        buildTrainingCard('word', {
          cardId: 'word:fork',
          skill: 'words',
          board: null,
          steps: [buildChoiceStep()],
          explanation: say('One piece, two targets.'),
        }),
      ],
    }),
}));

// @FollowsBlueprint test-component-render
describe('the opening trainer in a browser whose store cannot open', () => {
  beforeAll(() => {
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', undefined);
    stubBoardGeometry();
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('says progress will not be kept, reports the failed operation, and still reviews', async () => {
    expect((await screen.findByRole('status')).textContent).toBe(
      'This browser cannot store your progress. Answers from this visit will be lost when you close the page.',
    );
    expect(sentry.captureException).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'ReviewEventStoreUnavailableError' }),
      { tags: { operation: 'open' } },
    );
    act(() => {
      setNewCardsPerDay(1);
    });
    await startDailyReview();
    await userEvent.click(await screen.findByRole('button', { name: 'Show' }));
    expect(screen.getByRole('img', { name: 'Missed' })).toBeTruthy();
    expect(screen.getByText('Missed. The book move is 1... d5.')).toBeTruthy();
    expect(screen.queryByText(/cannot store your progress/)).toBeNull();
    await pressButton('Next');
    await screen.findByText('Your move');
    playMove('d7d5');
    await pressButton('Next');
    await screen.findByRole('heading', { name: 'Session complete' });
    screen.getByText(/cannot store your progress/);
  });

  it('says it on the summary of a training session, and not beside its board', async () => {
    await act(async () => {
      openScreen({ kind: 'training-session', skill: 'words', gameId: null });
      await Promise.resolve();
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Attack' }));
    expect(screen.queryByText(/cannot store your progress/)).toBeNull();
    await pressButton('Next');
    await screen.findByText('Perfect!');
    screen.getByText(/cannot store your progress/);
  });
});
