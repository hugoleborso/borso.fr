// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { openScreen } from '@/navigation/navigation.store';
import { buildChoiceStep, buildTrainingCard, say } from '@/training/training-machine.test-utils';
import {
  buildShortDocument,
  openApplication,
  playLineMoves,
  pressButton,
  selectDecksRow,
  SHORT_LINE_MOVES,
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
    stubDecksFetch(buildShortDocument());
    vi.stubGlobal('indexedDB', undefined);
    stubBoardGeometry();
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('says progress will not be kept, reports the failed operation, and still teaches a line', async () => {
    expect((await screen.findByRole('status')).textContent).toBe(
      'This browser cannot keep your progress.',
    );
    expect(sentry.captureException).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'ReviewEventStoreUnavailableError' }),
      { tags: { operation: 'open' } },
    );
    await selectDecksRow();
    await pressButton('Learn');
    await playLineMoves(SHORT_LINE_MOVES);
    expect(screen.queryByText(/cannot keep your progress/)).toBeNull();
    await playLineMoves(SHORT_LINE_MOVES);
    screen.getByText('You knew 2 of 2 moves');
    screen.getByText(/cannot keep your progress/);
  });

  it('says it on the summary of a training session, and not beside its board', async () => {
    await act(async () => {
      openScreen({ kind: 'training-session', skill: 'words', gameId: null });
      await Promise.resolve();
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Attack' }));
    expect(screen.queryByText(/cannot keep your progress/)).toBeNull();
    await pressButton('Next');
    await screen.findByText('Perfect!');
    screen.getByText(/cannot keep your progress/);
  });
});
