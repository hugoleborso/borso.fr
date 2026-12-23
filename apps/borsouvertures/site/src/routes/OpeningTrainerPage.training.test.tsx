// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import { openScreen } from '@/navigation/navigation.store';
import { readReviewLog } from '@/review/review-log.store';
import type { TrainingCard, TrainingSource } from '@/training/training-card.types';
import {
  buildChoiceStep,
  buildMovesStep,
  buildSquaresStep,
  buildTrainingCard,
  say,
} from '@/training/training-machine.test-utils';
import {
  openApplication,
  pressButton,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const sources = vi.hoisted(() => {
  const read = vi.fn<(skill: string) => Promise<TrainingSource>>();
  return { read, buildReader: (skill: string) => () => read(skill) };
});

vi.mock('@/training/puzzles/puzzle-sources.setup', () => {
  const { buildReader } = sources;
  return {
    readTacticsSourceRequest: buildReader('tactics'),
    readEndgameProblemsSourceRequest: buildReader('endgame-problems'),
    readReflexSourceRequest: buildReader('reflex'),
  };
});

vi.mock('@/training/content/content-sources.setup', () => {
  const { buildReader } = sources;
  return {
    readEndgameLessonsSourceRequest: buildReader('endgame-lessons'),
    readPatternsSourceRequest: buildReader('patterns'),
    readStrategySourceRequest: buildReader('strategy'),
    readWordsSourceRequest: buildReader('words'),
  };
});

vi.mock('@/training/openings/openings-source.setup', () => ({
  readOpeningsSourceRequest: sources.buildReader('openings'),
}));

vi.mock('@/training/vision/vision-source.setup', () => ({
  readVisionSourceRequest: sources.buildReader('vision'),
}));

vi.mock('@/games/blunder-source.setup', () => ({
  readBlundersSourceRequest: sources.buildReader('blunders'),
}));

const ARROW_ID_LENGTH = 'e2-e8'.length;

const EMPTY_BOARD = {
  fen: '8/8/8/8/8/8/8/8 w - - 0 1',
  orientation: 'white',
  introMoveUci: null,
  arePiecesHidden: true,
} as const;

const FORK_CARD = buildTrainingCard('word', {
  cardId: 'word:fork',
  skill: 'words',
  board: null,
  steps: [buildChoiceStep({ prompt: say('Fork') })],
  explanation: say('One piece, two targets.'),
});

function serve(cards: readonly TrainingCard[]): void {
  sources.read.mockResolvedValue({ listCards: () => cards });
}

function listArrows(): string[] {
  return [...document.querySelectorAll('marker')].map((marker) =>
    marker.id.slice(-ARROW_ID_LENGTH),
  );
}

async function openSkill(name: string): Promise<void> {
  await pressButton('Train');
  await pressButton(new RegExp(`^${name}`));
}

// @FollowsBlueprint test-component-render
describe('training a skill, one visit from the first load', () => {
  // @FollowsBlueprint test-jsdom-gap-stub
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('shows the nine skills with no rating yet, the opening decks and Explore on Train', async () => {
    await pressButton('Train');
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Problems',
      'Endgames',
      'Openings',
      'Positions',
      'Strategy',
      'Words',
      'Vision',
      'Reflex',
      'Blunders',
      'Opening decks',
      'Explore',
    ]);
  });

  it('says a failed load, leads back to Train, then opens the session on a retry', async () => {
    sources.read.mockRejectedValueOnce(new Error('unreachable'));
    await openSkill('Words');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await pressButton('Back');
    sources.read.mockRejectedValueOnce(new Error('unreachable'));
    await openSkill('Words');
    expect(await screen.findByRole('alert')).toBeTruthy();
    serve([FORK_CARD]);
    await pressButton('Try again');
    expect(await screen.findByText('Fork')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Main sections' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
  });

  it('shows the right answer after a miss, stores it once and sums the session up', async () => {
    serve([FORK_CARD]);
    await openSkill('Words');
    await userEvent.click(await screen.findByRole('button', { name: 'Trade' }));
    const verdict = screen.getByRole('status');
    expect(verdict.textContent).toContain('Not this time');
    expect(verdict.textContent).toContain('Attack');
    expect(verdict.textContent).toContain('One piece, two targets.');
    expect(verdict.closest('[data-board-stage-panel]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Trade' }).closest('[inert]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Read all' })).toBeNull();
    expect(readReviewLog().events.map((event) => [event.cardId, event.outcome])).toEqual([
      ['word:fork', 'missed'],
    ]);
    await pressButton('Next');
    expect(screen.getByText('Once more')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Attack' }));
    await pressButton('Next');
    expect(await screen.findByText('Good practice')).toBeTruthy();
    expect(screen.getByText('0/1')).toBeTruthy();
    expect(screen.getByText('0/100 points')).toBeTruthy();
    expect(readReviewLog().events).toHaveLength(1);
    await pressButton('Done');
    expect(screen.getByRole('heading', { name: 'Train' })).toBeTruthy();
  });

  it('opens the whole explanation and its source in a sheet', async () => {
    serve([{ ...FORK_CARD, skill: 'strategy', sourceUrl: 'https://lichess.org/training/0000D' }]);
    await openSkill('Strategy');
    await userEvent.click(await screen.findByRole('button', { name: 'Trade' }));
    expect(screen.queryByRole('link', { name: 'See the source' })).toBeNull();
    await pressButton('Read all');
    const sheet = within(screen.getByRole('dialog', { name: 'Attack' }));
    expect(sheet.getByText('One piece, two targets.')).toBeTruthy();
    expect(sheet.getByRole('link', { name: 'See the source' }).getAttribute('href')).toBe(
      'https://lichess.org/training/0000D',
    );
    await pressButton('Close the explanation');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('draws the move that starts a plan after the last answer, never between the two', async () => {
    serve([
      buildTrainingCard('plan', {
        cardId: 'strategy:plan',
        skill: 'patterns',
        steps: [
          buildChoiceStep({ feedback: say('His king is stuck.') }),
          buildChoiceStep({ prompt: say('Why this plan?') }),
        ],
        explanation: say('The rook comes to e8.'),
        startingMoveUci: 'e2e8',
      }),
    ]);
    await openSkill('Positions');
    expect(await screen.findByText('Which plan?')).toBeTruthy();
    expect(listArrows()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Trade' }));
    expect(screen.getByText('His king is stuck.')).toBeTruthy();
    expect(listArrows()).toEqual([]);
    await pressButton('Next');
    expect(screen.getByText('Why this plan?')).toBeTruthy();
    expect(listArrows()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Attack' }));
    expect(screen.getByText('The rook comes to e8.')).toBeTruthy();
    expect(listArrows()).toEqual(['e2-e8']);
  });

  it('says only whose turn it is above a problem, and speaks a whole sentence', async () => {
    serve([
      buildTrainingCard('problem', {
        cardId: 'tactic:one',
        skill: 'tactics',
        steps: [{ ...buildMovesStep(), prompt: null }],
      }),
    ]);
    await openSkill('Problems');
    expect((await screen.findByText('White to move')).getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('White to play. Find the best move.').className).toBe('sr-only');
  });

  it('asks for a square on a board without pieces, and pays its points', async () => {
    serve([
      buildTrainingCard('square', {
        cardId: 'vision:square-e4',
        skill: 'vision',
        board: EMPTY_BOARD,
        steps: [buildSquaresStep({ prompt: say('Tap e4'), answerSquares: ['e4'] })],
        explanation: say('A centre square.'),
      }),
    ]);
    await openSkill('Vision');
    expect(await screen.findByText('Tap e4')).toBeTruthy();
    const square = document.querySelector<HTMLElement>('[data-square="e4"]');
    await act(() => {
      square?.click();
      return Promise.resolve();
    });
    expect(screen.getByRole('heading', { name: 'Right!' })).toBeTruthy();
    await pressButton('Next');
    expect(await screen.findByText('Perfect!')).toBeTruthy();
    expect(screen.getByText('5/100 points')).toBeTruthy();
    expect(screen.getByRole('img', { name: /^Braise/ })).toBeTruthy();
    await pressButton('Again');
    expect(await screen.findByText('Tap e4')).toBeTruthy();
    await pressButton('Leave the session');
    expect(screen.getByRole('heading', { name: 'Train' })).toBeTruthy();
  });

  it('keeps the blunders of one game, and leaves to that game', async () => {
    serve(
      ['blunder:game-1-12', 'blunder:game-2-9'].map((cardId) =>
        buildTrainingCard('blunder', {
          cardId,
          skill: 'blunders',
          steps: [buildChoiceStep({ prompt: say(cardId) })],
        }),
      ),
    );
    await act(() => {
      openScreen({ kind: 'training-session', skill: 'blunders', gameId: 'game-1' });
      return Promise.resolve();
    });
    expect(await screen.findByText('blunder:game-1-12')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Blunders, question 1 of 1' })).toBeTruthy();
    await pressButton('Leave the session');
    expect(screen.getByRole('button', { name: 'Games' }).getAttribute('aria-current')).toBe('page');
  });

  it('says there is nothing to train when a skill has no card', async () => {
    serve([]);
    await openSkill('Blunders');
    expect(await screen.findByText('Nothing to train here yet')).toBeTruthy();
  });
});
