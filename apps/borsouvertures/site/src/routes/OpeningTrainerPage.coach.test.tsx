// @vitest-environment jsdom
import { deriveCalendarDay } from '@domain/calendar-day.core';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import { keepGameAnalyses } from '@/games/game-analyses.store';
import { buildAnalysis, buildBlunder, buildPlayedGame } from '@/games/games.test-utils';
import { keepPlayedGames } from '@/games/played-games.store';
import { buildMovesUci } from '@/ratings/played-game.test-utils';
import { putStoredReviewEvents } from '@/review/review-event-store.adapter';
import { mergeIntoReviewLog, readReviewLog } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
import { setPlayerName } from '@/state/appState';
import type { TrainingSource } from '@/training/training-card.types';
import { buildChoiceStep, buildTrainingCard, say } from '@/training/training-machine.test-utils';
import {
  openApplication,
  pressButton,
  readCount,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const refreshRecentGames = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const recordProductEvent = vi.hoisted(() => vi.fn());

vi.mock('@/games/game-import.setup', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  refreshRecentGames,
}));

vi.mock('@/observability/error-reporting.adapter', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recordProductEvent,
}));

const WORD_CARDS = Array.from({ length: 8 }, (_unused, index) =>
  buildTrainingCard('word', {
    cardId: `word:w${String(index)}`,
    skill: 'words',
    rating: 1600,
    board: null,
    steps: [buildChoiceStep({ prompt: say(`Word ${String(index)}`) })],
    explanation: say('One piece, two targets.'),
  }),
);

vi.mock('@/training/content/content-sources.setup', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readWordsSourceRequest: (): Promise<TrainingSource> =>
    Promise.resolve({ listCards: () => WORD_CARDS }),
}));

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const LOADED_AT = Date.parse('2026-12-21T12:00:00.000Z');
const GAME_ID = 'chesscom-live-1001';

function buildAnswerDaysAgo(sequence: number, cardId: string, daysAgo: number) {
  const answeredAt = new Date(LOADED_AT - daysAgo * MILLISECONDS_PER_DAY);
  return buildReviewEvent(sequence, cardId, answeredAt.toISOString(), 'recalled', {
    calendarDay: deriveCalendarDay(answeredAt, -answeredAt.getTimezoneOffset()),
  });
}

const EARLIER_ANSWERS = ['word:w0', 'word:w1', 'word:w2', 'word:w3', 'strategy:earlier'].map(
  (cardId, index) => buildAnswerDaysAgo(index + 1, cardId, 10),
);

function listGameEvents() {
  return readReviewLog().events.filter((event) => event.cardId === `game:${GAME_ID}`);
}

async function replayTheBlunder(): Promise<void> {
  await act(async () => {
    await mergeIntoReviewLog([buildAnswerDaysAgo(9, `blunder:${GAME_ID}-5`, 0)]);
  });
}

async function visitCoachUntilTheGameIsStored(): Promise<void> {
  await pressButton('Train');
  await pressButton('Coach');
  await vi.waitFor(() => {
    expect(listGameEvents()).toHaveLength(1);
  });
}

function readCelebration() {
  return screen.getByRole('status').textContent;
}

async function tapCelebration(): Promise<void> {
  await userEvent.click(within(screen.getByRole('status')).getByRole('button'));
}

function isMissionCompleted(event: unknown): event is { missionId: string } {
  return typeof event === 'object' && event !== null && 'missionId' in event;
}

function readTodayPercent(): string | null {
  return screen.getByRole('progressbar', { name: 'Today' }).getAttribute('aria-valuenow');
}

// @FollowsBlueprint test-component-render
describe('the coach, opened over a log and played games', () => {
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: LOADED_AT });
    const factory = new IDBFactory();
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', factory);
    stubBoardGeometry();
    await putStoredReviewEvents(factory, EARLIER_ANSWERS);
    setPlayerName('chesscom', 'invented-player');
    await keepPlayedGames('invented-player', [
      buildPlayedGame({ endedAt: new Date(LOADED_AT).toISOString() }),
      buildPlayedGame({ id: 'chesscom-live-1002', movesUci: buildMovesUci(20) }),
    ]);
    await keepGameAnalyses([buildAnalysis({ blunders: [buildBlunder()] })]);
  });

  beforeEach(async () => {
    refreshRecentGames.mockClear();
    await openApplication();
  });

  it('looks for recent games on opening, and speaks of the waiting blunder', async () => {
    await vi.waitFor(() => {
      expect(refreshRecentGames).toHaveBeenCalled();
    });
    expect(screen.queryByRole('button', { name: 'Add my games' })).toBeNull();
    expect(readReviewLog().events.map((event) => event.cardId)).toEqual(
      EARLIER_ANSWERS.map((event) => event.cardId),
    );
  });

  it('stores a game once every blunder of it was replayed, whatever the visits', async () => {
    await replayTheBlunder();
    expect(readTodayPercent()).toBe('20');
    await visitCoachUntilTheGameIsStored();
    await pressButton('Train');
    await pressButton('Coach');
    await vi.waitFor(() => {
      expect(refreshRecentGames.mock.calls.length).toBe(3);
    });
    expect(listGameEvents()).toHaveLength(1);
    expect(readTodayPercent()).toBe('50');
  });

  it('gives the points of the harder cards, the mission once, and each celebration in turn, then shows the same points on Coach and on Progress', async () => {
    await replayTheBlunder();
    await visitCoachUntilTheGameIsStored();
    await pressButton('Train');
    await pressButton(/^Words\s*\d+ provisional$/);
    let goalScreens = 0;
    for (const card of WORD_CARDS) {
      await userEvent.click(await screen.findByRole('button', { name: 'Attack' }));
      expect(card.rating).toBe(1600);
      await pressButton('Next');
      const goalButton = screen.queryByRole('button', { name: 'Continue' });
      if (goalButton !== null) {
        goalScreens += 1;
        await userEvent.click(goalButton);
      }
    }
    expect(goalScreens).toBe(1);
    expect(await screen.findByText('Perfect!')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Braise, proud' })).toBeTruthy();
    expect(readCelebration()).toMatch(/^Level \d, /);
    await tapCelebration();
    expect(readCelebration()).toContain('Mission done!');
    await tapCelebration();
    expect(readCelebration()).toMatch(/^\d+ points, your best day ever!/);
    expect(within(screen.getByRole('status')).queryByRole('button')).toBeNull();
    const missionEvents = recordProductEvent.mock.calls.flat().filter(isMissionCompleted);
    expect(missionEvents).toEqual([{ name: 'mission_completed', missionId: 'words' }]);

    await pressButton('Done');
    await pressButton('Coach');
    const level = screen.getByRole('img', { name: /^Level \d, / }).getAttribute('aria-label');
    await pressButton('Progress');
    await userEvent.click(await screen.findByRole('tab', { name: 'Level' }));
    expect(await screen.findByRole('progressbar', { name: String(level) })).toBeTruthy();
    expect(Number(readCount('Points in all'))).toBeGreaterThan(100);
    expect(readCount('Streak')).toBe('1 day');
    await userEvent.click(screen.getByRole('tab', { name: 'Openings' }));
    expect(screen.queryByRole('progressbar', { name: String(level) })).toBeNull();
    const panel = within(screen.getByRole('tabpanel', { name: 'Openings' }));
    const [everyOpening, ...openings] = within(panel.getByRole('list')).getAllByRole('listitem');
    expect(everyOpening?.textContent).toMatch(
      /^All openings.*Last 20 games.*In games: gap to your own rating\.$/,
    );
    expect(openings.length).toBeGreaterThan(0);
    expect(panel.queryByRole('button', { name: 'Add my games' })).toBeNull();
    expect(panel.getByRole('heading', { name: 'Zukertort Opening' })).toBeTruthy();
    expect(panel.getAllByText('5 games needed')).toHaveLength(3);
    await userEvent.selectOptions(panel.getByRole('combobox', { name: 'Time control' }), 'rapid');
    expect(panel.queryByRole('heading', { name: 'Zukertort Opening' })).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Skills' }));
    expect(screen.getByText('12 answers')).toBeTruthy();
  });
});
