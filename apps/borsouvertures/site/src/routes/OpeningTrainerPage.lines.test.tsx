// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { openScreen } from '@/navigation/navigation.store';
import { readReviewLog } from '@/review/review-log.store';
import {
  buildShortDocument,
  openApplication,
  openDeckList,
  playLineMoves,
  pressButton,
  readCount,
  readLineEnd,
  SHORT_LINE_MOVES,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const NOW = Date.parse('2026-12-21T12:00:00.000Z');
const DECK_ID = 'albin-countergambit';

function selectAnswersOfToday() {
  return readReviewLog().events.filter((event) => event.calendarDay === '2026-12-21');
}

async function openDeck(deckId: string): Promise<void> {
  await act(() => {
    openScreen({ kind: 'deck', deckId });
    return Promise.resolve();
  });
}

function countArrows(): number {
  return document.querySelectorAll('marker').length;
}

// @FollowsBlueprint test-component-render
describe('learning the lines of a deck, one visit', () => {
  // @FollowsBlueprint test-jsdom-gap-stub
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    window.localStorage.clear();
    stubDecksFetch(buildShortDocument({ hasTrap: true, nameCount: 2 }));
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
  });

  beforeEach(openApplication);

  it('offers a line to learn when nothing is left today', async () => {
    act(() => {
      openScreen({ kind: 'decks' });
    });
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'New cards per day' }),
      '0',
    );
    expect(readCount('lines')).toBe('0');
    expect(readCount('cards')).toBe('0');
    expect(screen.getByText('Nothing left for today.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Learn' })).toBeTruthy();
    await pressButton('Main line');
    expect(screen.getByText('Guided · 1/2')).toBeTruthy();
    await pressButton('Leave the session');
    expect(screen.getByText('You play Black')).toBeTruthy();
  });

  it('teaches the first line with no new card left today, guided then from memory', async () => {
    await openDeck(DECK_ID);
    expect(screen.getByText('0 / 2 learned')).toBeTruthy();
    await pressButton('Learn');
    expect(screen.getByRole('heading', { name: 'Main line' })).toBeTruthy();
    expect(screen.getByText('Guided · 1/2')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show' })).toBeNull();
    expect(screen.queryByRole('img', { name: /^Evaluation/ })).toBeNull();
    await screen.findByText('1... d5');
    expect(countArrows()).toBe(1);
    expect(screen.getByText('black pawn on d7 goes to d5')).toBeTruthy();
    expect(screen.getByText('English idea 1.')).toBeTruthy();
    await playLineMoves(['g8f6']);
    expect(screen.getByText('1... d5')).toBeTruthy();
    expect(countArrows()).toBe(1);
    await playLineMoves(SHORT_LINE_MOVES);
    expect(readReviewLog().events).toEqual([]);

    await screen.findByText('From memory · 1/2', {}, { timeout: 5000 });
    await screen.findByText('Your move');
    expect(countArrows()).toBe(0);
    expect(screen.getByText('White played 1. d4')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Idea' })).toBeNull();
    await playLineMoves(['g8f6']);
    expect(screen.getByRole('img', { name: 'Missed' })).toBeTruthy();
    await screen.findByText('1... d5');
    expect(screen.queryByRole('img', { name: 'Missed' })).toBeNull();
    expect(countArrows()).toBe(1);
    expect(screen.getByText('English idea 1.')).toBeTruthy();
    await playLineMoves([...SHORT_LINE_MOVES, 'd7d5']);
    expect(readLineEnd()).toBe('You knew 1 of 2 movesLine learned');
    expect(selectAnswersOfToday().map((event) => event.outcome)).toEqual(['missed', 'recalled']);
  });

  it('shows both lines learned, since they share their moves, and goes round the deck', async () => {
    await openDeck(DECK_ID);
    expect(screen.getByText('2 / 2 learned')).toBeTruthy();
    const lines = within(screen.getByRole('tabpanel', { name: 'Lines' }));
    expect(lines.getAllByText('learned')).toHaveLength(2);
    await pressButton('Review');
    expect(screen.getByRole('heading', { name: 'Second line' })).toBeTruthy();
    expect(screen.getByText('From memory · 1/2')).toBeTruthy();
    await playLineMoves(SHORT_LINE_MOVES);
    expect(readLineEnd()).toBe('You knew 2 of 2 moves');
    expect(selectAnswersOfToday()).toHaveLength(2);
    await pressButton('Next line');
    expect(screen.getByRole('heading', { name: 'Main line' })).toBeTruthy();
    await playLineMoves(SHORT_LINE_MOVES);
    await pressButton('Leave the session');
    await pressButton('Review');
    expect(screen.getByRole('heading', { name: 'Second line' })).toBeTruthy();
    expect(selectAnswersOfToday()).toHaveLength(2);
    await pressButton('Leave the session');
  });

  it('starts the traps of the deck from their tab, whatever the daily limit', async () => {
    await openDeck(DECK_ID);
    act(() => {
      screen.getByRole('tab', { name: 'Traps' }).click();
    });
    expect(screen.getByText('1 card · 0 due · 1 new')).toBeTruthy();
    await pressButton('Start');
    expect(screen.getByRole('heading', { name: 'Albin Countergambit · 1/1' })).toBeTruthy();
    await pressButton('Leave the session');
    expect(screen.getByRole('tab', { name: 'Play' })).toBeTruthy();
  });

  it('gives the names deck one button and no tab', async () => {
    await openDeckList();
    await pressButton(/^Opening names/);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByText('2 cards · 0 due · 2 new')).toBeTruthy();
    expect(screen.queryByText(/^You play/)).toBeNull();
    await pressButton('Review');
    expect(screen.getByRole('heading', { name: 'Opening names · 1/2' })).toBeTruthy();
  });
});
