// @vitest-environment jsdom
import { deriveCalendarDay } from '@domain/calendar-day.core';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import { putStoredReviewEvents } from '@/review/review-event-store.adapter';
import { buildReviewEvent } from '@/review/review.test-utils';
import { parsePersistedState } from '@/state/persistedState.utils';
import type { TrainingSource } from '@/training/training-card.types';
import { buildChoiceStep, buildTrainingCard, say } from '@/training/training-machine.test-utils';
import {
  listHoldersBelowTheRoot,
  openApplication,
  pressButton,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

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

const NOW = new Date('2026-12-21T12:00:00.000Z');
const TODAY = deriveCalendarDay(NOW, -NOW.getTimezoneOffset());
const TACTICS_THAT_GIVE_105_POINTS = 7;

function buildDayOfTactics(day: string, firstSequence: number) {
  return Array.from({ length: TACTICS_THAT_GIVE_105_POINTS }, (_unused, index) =>
    buildReviewEvent(
      firstSequence + index,
      `tactic:${day}-${String(index)}`,
      `${day}T08:00:00.000Z`,
    ),
  );
}

async function pickGoals(...goals: readonly string[]): Promise<void> {
  await pressButton('Settings');
  await userEvent.click(screen.getByRole('tab', { name: 'General' }));
  for (const goal of goals) {
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Daily goal' }), goal);
  }
  await pressButton('Close settings');
}

function readCoach() {
  const meter = screen.getByRole('progressbar', { name: 'Today' });
  return {
    percent: meter.getAttribute('aria-valuenow'),
    isFlameOf: (days: string) => screen.queryByRole('img', { name: `Flame: ${days}` }) !== null,
    isProud: screen.queryByRole('img', { name: 'Braise, proud' }) !== null,
  };
}

interface GoalScreen {
  text: string | null;
  className: string;
  holders: string[];
}

async function listGoalScreensOfASession(): Promise<GoalScreen[]> {
  await pressButton('Train');
  await pressButton(/^Words/);
  const goalScreens: GoalScreen[] = [];
  while (screen.queryByRole('button', { name: 'Done' }) === null) {
    await userEvent.click(await screen.findByRole('button', { name: 'Attack' }));
    await pressButton('Next');
    const goalButton = screen.queryByRole('button', { name: 'Continue' });
    if (goalButton !== null) {
      const goalScreen = screen.getByRole('status');
      goalScreens.push({
        text: goalScreen.textContent,
        className: goalScreen.className,
        holders: listHoldersBelowTheRoot(goalScreen),
      });
      await userEvent.click(goalButton);
    }
  }
  return goalScreens;
}

// @FollowsBlueprint test-component-render
describe('a daily goal he picked, over a day that had reached 100 points', () => {
  // @FollowsBlueprint test-jsdom-gap-stub
  beforeAll(async () => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const factory = new IDBFactory();
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', factory);
    stubBoardGeometry();
    await putStoredReviewEvents(factory, [
      ...buildDayOfTactics('2026-12-20', 1),
      ...buildDayOfTactics('2026-12-21', 11),
    ]);
    await openApplication();
  });

  it('makes today unfinished, keeps yesterday lit, and celebrates once past the new goal', async () => {
    expect(readCoach()).toMatchObject({ percent: '100', isProud: true });
    expect(readCoach().isFlameOf('2 days')).toBe(true);

    await pickGoals('200', '150');
    expect(readCoach()).toMatchObject({ percent: '70', isProud: false });
    expect(readCoach().isFlameOf('1 day')).toBe(true);
    const stored = parsePersistedState(window.localStorage.getItem('borsouvertures.v1'));
    expect(stored.pickedGoals).toEqual([{ fromDay: TODAY, points: 150 }]);

    const goalScreens = await listGoalScreensOfASession();
    expect(goalScreens).toHaveLength(1);
    expect(goalScreens[0]?.text).toMatch(/^1[5-6]\d\/150 points/);
    expect(goalScreens[0]?.text).toContain('2 days');
    expect(goalScreens[0]?.className).toMatch(/^absolute inset-0 /);
    expect(goalScreens[0]?.holders).toEqual([]);
    const actionBar =
      screen.getByRole('button', { name: 'Done' }).parentElement?.parentElement ?? null;
    expect(listHoldersBelowTheRoot(actionBar)).toEqual([]);
    const summary = within(screen.getByRole('main'));
    expect(await summary.findByText(/^\d+\/150 points$/)).toBeTruthy();
    await pressButton('Done');
    await pressButton('Coach');
    expect(readCoach()).toMatchObject({ percent: '100', isProud: true });
    expect(readCoach().isFlameOf('2 days')).toBe(true);
  });
});
