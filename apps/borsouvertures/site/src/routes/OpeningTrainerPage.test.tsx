// @vitest-environment jsdom
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import type { DecksDocument } from '@/decks/deck.utils';
import { readReviewLog } from '@/review/review-log.store';
import { setNewCardsPerDay } from '@/state/appState';
import {
  buildShortDocument,
  openApplication,
  playLineMoves,
  readCount,
  selectDecksRow,
  selectExploreTab,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

function buildDocumentWithNames(): DecksDocument {
  const document = buildExampleDocument();
  const nameDecks = buildShortDocument({ nameCount: 6 }).decks.slice(document.decks.length);
  return { ...document, decks: [...document.decks, ...nameDecks] };
}

function pickThreeNewCardsPerDay(): void {
  act(() => {
    setNewCardsPerDay(3);
  });
}

// @FollowsBlueprint test-component-render
describe('the opening trainer, one visit from the first load', () => {
  // @FollowsBlueprint test-jsdom-gap-stub
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  beforeAll(async () => {
    window.localStorage.clear();
    stubDecksFetch(buildDocumentWithNames());
    vi.stubGlobal('indexedDB', new IDBFactory());
    stubBoardGeometry();
  });

  beforeEach(async () => {
    await openApplication();
  });

  it('opens on Coach with one sentence, the flame, the points, the level and three missions', () => {
    expect(screen.getByRole('button', { name: 'Coach' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('img', { name: /^Braise, / })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Flame: 0 days' })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Today' }).getAttribute('aria-valuenow')).toBe(
      '0',
    );
    expect(screen.getByRole('img', { name: 'Level 1, Pawn' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: "Today's missions" })).toBeTruthy();
    expect(within(screen.getByRole('main')).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('sends to Games while no game is known', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Add my games' }));
    expect(screen.getByRole('button', { name: 'Games' }).getAttribute('aria-current')).toBe('page');
  });

  it('opens the decks on the daily review, alone, and lists the decks under the other tab', async () => {
    await selectDecksRow();
    const today = await screen.findByRole('tabpanel', { name: 'Today' });
    expect(within(today).queryByRole('heading')).toBeNull();
    expect(screen.getByRole('tablist').parentElement?.className).toContain('pt-2');
    expect(readCount('lines')).toBe('0');
    expect(readCount('cards')).toBe('6');
    expect(screen.getByRole('button', { name: 'Start' })).toHaveProperty('disabled', false);
    expect(screen.queryByRole('heading', { name: 'Opening decks' })).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Decks' }));
    const decks = within(screen.getByRole('tabpanel', { name: 'Decks' }));
    expect(decks.getByRole('list').children).toHaveLength(decks.getAllByRole('button').length);
    for (const row of decks.getAllByRole('listitem')) {
      expect(row.className).toBe('border-b border-rule last:border-b-0');
      expect(row.firstElementChild?.className).not.toContain('border-b');
    }
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });

  it('switches screens from the tab bar and opens a deck page', async () => {
    await selectDecksRow();
    expect(screen.getByRole('button', { name: 'Train' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: 'Coach' }).getAttribute('aria-current')).toBeNull();
    expect(await screen.findByRole('combobox', { name: 'New cards per day' })).toHaveProperty(
      'value',
      '10',
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Decks' }));
    expect(screen.getByRole('heading', { name: 'Opening decks' })).toBeTruthy();

    await userEvent.click(
      screen.getByRole('button', {
        name: /Albin Countergambit.*Black · 0 \/ 2 learned$/,
      }),
    );
    expect(screen.getByRole('heading', { name: 'Albin Countergambit' })).toBeTruthy();
    expect(screen.getByText('You play Black')).toBeTruthy();

    expect(screen.getByRole('tab', { name: 'Lines' }).getAttribute('aria-selected')).toBe('true');
    const lines = within(screen.getByRole('tabpanel', { name: 'Lines' }));
    expect(lines.queryByRole('heading')).toBeNull();
    expect(lines.getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Main line' }));
    expect(screen.queryByRole('heading', { name: 'Albin Countergambit' })).toBeNull();
    const mainLineMoves = ['d7d5', 'e7e5', 'd5d4', 'b8c6'];
    await playLineMoves([...mainLineMoves, ...mainLineMoves]);
    await userEvent.click(screen.getByRole('button', { name: 'Replay the line' }));
    const line = within(screen.getByRole('region', { name: 'Main line' }));
    expect(line.getByText('Starting position')).toBeTruthy();
    expect(line.getByText('0 of 8')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous move' })).toHaveProperty('disabled', true);
    await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
    expect(line.getByText('1. d4')).toBeTruthy();
    expect(line.getByText('white pawn on d2 goes to d4')).toBeTruthy();
    expect(line.queryByRole('region', { name: 'Idea' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
    expect(line.getByText('black pawn on d7 goes to d5')).toBeTruthy();
    expect(line.getByText('English idea 1.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'End of the line' }));
    expect(line.getByText('4... Nc6')).toBeTruthy();
    expect(line.getByText('8 of 8')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next move' })).toHaveProperty('disabled', true);
    await userEvent.click(screen.getByRole('button', { name: 'Previous move' }));
    expect(line.getByText('white knight on g1 goes to f3')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Start of the line' }));
    expect(line.getByText('Starting position')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('You knew 4 of 4 moves')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Next line' }));
    expect(screen.getByRole('heading', { name: 'Lasker Trap' })).toBeTruthy();
    expect(screen.getByText('Guided · 1/5')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Leave the session' }));
    expect(screen.getByRole('heading', { name: 'Albin Countergambit' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'All opening decks' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Decks' }));
    expect(screen.getByRole('heading', { name: 'Opening decks' })).toBeTruthy();
  });

  it('applies the new cards per day the reader picks', async () => {
    await selectDecksRow();
    await userEvent.selectOptions(
      await screen.findByRole('combobox', { name: 'New cards per day' }),
      '3',
    );
    expect(readCount('cards')).toBe('3');
  });

  it('leaves the counts of the day unchanged after time spent in Explore', async () => {
    pickThreeNewCardsPerDay();
    const answersBefore = readReviewLog().events;
    await selectExploreTab();
    expect(screen.getByRole('region', { name: 'Explore' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Train' }).getAttribute('aria-current')).toBe('page');
    await userEvent.click(screen.getByRole('button', { name: /^1\.\se4/ }));
    expect(screen.getByText('1. e4')).toBeTruthy();
    await selectDecksRow();
    expect(readCount('lines')).toBe('0');
    expect(readCount('cards')).toBe('3');
    expect(readReviewLog().events).toEqual(answersBefore);
  });

  it('names its sources on Credits, and opens the digests in a viewer of their own', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await userEvent.click(screen.getByRole('tab', { name: 'General' }));
    await userEvent.click(screen.getByRole('button', { name: 'Credits' }));
    expect(screen.getByRole('heading', { name: 'Credits' })).toBeTruthy();
    expect(screen.getByText('CC0 1.0')).toBeTruthy();
    expect(screen.getByText('CC BY-SA 4.0')).toBeTruthy();
    expect(screen.getByText('GPL-3.0')).toBeTruthy();
    await userEvent.click(screen.getByRole('tab', { name: 'Stockfish' }));
    expect(
      screen.getByRole('link', { name: 'Source code at tag v19.0.1' }).getAttribute('href'),
    ).toBe('https://github.com/nmrugg/stockfish.js/tree/v19.0.1');
    const digest = 'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de';
    expect(screen.queryByText(digest)).toBeNull();
    const title = 'SHA-256 of the distributed files';
    await userEvent.click(screen.getByRole('button', { name: title }));
    const viewer = within(screen.getByRole('dialog', { name: title }));
    expect(viewer.getByText(digest).closest('[data-text-viewer]')).not.toBeNull();
    await userEvent.click(viewer.getByRole('button', { name: 'Close the digests' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: 'Artwork' }));
    const artwork = within(screen.getByRole('list', { name: 'Artwork' }));
    expect(artwork.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Coach' }).getAttribute('aria-current')).toBeNull();
  });
});
