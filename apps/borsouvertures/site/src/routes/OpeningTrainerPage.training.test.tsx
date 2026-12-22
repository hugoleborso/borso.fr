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

async function openSkill(name: string): Promise<void> {
  await pressButton('Train');
  await pressButton(new RegExp(`^${name}`));
}

// @FollowsBlueprint test-component-render
describe('training a skill, one visit from the first load', () => {
  beforeAll(() => {
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('shows the nine skills as not known yet, the opening decks and Explore on Train', async () => {
    await pressButton('Train');
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Problemsnot known yet',
      'Endgamesnot known yet',
      'Openingsnot known yet',
      'Positionsnot known yet',
      'Strategynot known yet',
      'Wordsnot known yet',
      'Visionnot known yet',
      'Reflexnot known yet',
      'Blundersnot known yet',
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
