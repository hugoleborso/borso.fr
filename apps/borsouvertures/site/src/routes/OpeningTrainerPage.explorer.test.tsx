import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { buildExampleDocument } from '@/decks/deck.test-utils';
import { replaceExplorerMoves } from '@/explorer/explorer.store';
import { listStoredDeckLineEvents } from '@/personal-deck/deck-line-event-store.adapter';
import { readReviewLog } from '@/review/review-log.store';
import { setSide } from '@/state/appState';
import {
  openApplication,
  selectExploreTab,
  stubBoardGeometry,
  stubDecksFetch,
} from './trainer-page.test-utils';

const factory = new IDBFactory();
const ARROW_ID_PREFIX = /^bors-board-arrowhead-\d+-/;
const CLASSICAL_LINE = [/^1\. e4/, /^1\.\.\. e5/, /^2\. Nf3/, /^2\.\.\. Nc6/, /^3\. Bc4/];

async function openExplore(): Promise<void> {
  await selectExploreTab();
  screen.getByRole('region', { name: 'Explore' });
}

async function playCandidate(notation: RegExp): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: notation }));
}

async function playClassicalLine(): Promise<void> {
  for (const notation of CLASSICAL_LINE) await playCandidate(notation);
}

function listArrowMoves(): string[] {
  const region = screen.getByRole('region', { name: 'Explore' });
  return [...region.querySelectorAll('marker')].map((marker) =>
    marker.id.replace(ARROW_ID_PREFIX, ''),
  );
}

function readFirstSquare(): string | null {
  const region = screen.getByRole('region', { name: 'Explore' });
  return region.querySelector('[data-square]')?.getAttribute('data-square') ?? null;
}

// @FollowsBlueprint test-component-render
describe('the open explorer and the personal deck', () => {
  beforeAll(() => {
    window.localStorage.clear();
    stubDecksFetch(buildExampleDocument());
    vi.stubGlobal('indexedDB', factory);
    stubBoardGeometry();
  });

  beforeEach(async () => {
    setSide('white');
    replaceExplorerMoves([]);
    await openApplication();
  });

  it('names the opening at each step, and lists the moves the book knows', async () => {
    await openExplore();
    expect(screen.getByRole('heading', { name: 'No named opening yet' })).toBeTruthy();
    expect(screen.getByText('Starting position')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add to my deck' })).toHaveProperty('disabled', true);
    await playClassicalLine();
    expect(screen.getByRole('heading', { name: 'Classical' })).toBeTruthy();
    expect(screen.getByText('1. e4 e5 2. Nf3 Nc6 3. Bc4')).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: /^3\.\.\./ })).toEqual([]);
  });

  it('takes a move back and goes back to the start', async () => {
    await openExplore();
    await playClassicalLine();
    await userEvent.click(screen.getByRole('button', { name: 'Take back the last move' }));
    expect(screen.getByText('1. e4 e5 2. Nf3 Nc6')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Back to the starting position' }));
    expect(screen.getByText('Starting position')).toBeTruthy();
  });

  it('refuses a line that holds no move of the side he plays', async () => {
    await openExplore();
    await userEvent.click(screen.getByRole('button', { name: 'Side you play' }));
    await playCandidate(/^1\. e4/);
    await userEvent.click(screen.getByRole('button', { name: 'Add to my deck' }));
    expect(screen.getByText('This line holds no move of yours')).toBeTruthy();
  });

  it('keeps the moves played while the reader visits another tab', async () => {
    await openExplore();
    await playCandidate(/^1\. e4/);
    await userEvent.click(screen.getByRole('button', { name: 'Opening decks' }));
    await openExplore();
    expect(screen.getByRole('button', { name: 'Take back the last move' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.getByRole('button', { name: /^1\.\.\. e5/ })).toBeTruthy();
  });

  it('draws an arrow for every move the book knows', async () => {
    await openExplore();
    expect(listArrowMoves()).toEqual(['e2-e4']);
    await playCandidate(/^1\. e4/);
    expect(listArrowMoves()).toEqual(['e7-e5']);
  });

  it('says the position is outside the known openings once the moves leave the book', async () => {
    await openExplore();
    expect(screen.queryByText('Outside the known openings')).toBeNull();
    act(() => {
      replaceExplorerMoves(['a2a3']);
    });
    expect(screen.getByText('Outside the known openings').getAttribute('role')).toBe('status');
  });

  // @FollowsBlueprint test-scenario-e2e
  it('adds a line to My lines, refuses it a second time, shows it on Decks and removes it', async () => {
    await openExplore();
    await playClassicalLine();
    await userEvent.click(screen.getByRole('button', { name: 'Add to my deck' }));
    expect(screen.getByText('Added to My lines, White')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add to my deck' })).toHaveProperty('disabled', true);
    await vi.waitFor(async () => {
      expect(await listStoredDeckLineEvents(factory)).toEqual([
        expect.objectContaining({
          kind: 'line-added',
          side: 'white',
          movesUci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'],
          openingName: 'Classical',
          receivedAt: null,
        }),
      ]);
    });

    await userEvent.click(screen.getByRole('button', { name: 'Opening decks' }));
    const myLines = screen.getByRole('button', { name: /^My lines/ });
    expect(myLines.textContent).toContain('3 cards');
    await userEvent.click(myLines);
    await userEvent.click(screen.getByRole('tab', { name: 'Lines' }));
    await userEvent.click(screen.getByRole('button', { name: 'Classical' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next move' }));
    expect(
      within(screen.getByRole('region', { name: 'Opening' })).getByText('Classical'),
    ).toBeTruthy();
    expect(readReviewLog().events).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByRole('heading', { name: 'Opening decks' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^My lines/ })).toBeNull();
    await vi.waitFor(async () => {
      const storedKinds = (await listStoredDeckLineEvents(factory)).map((event) => event.kind);
      expect(storedKinds.toSorted()).toEqual(['line-added', 'line-removed']);
    });
  });

  it('turns the board to the side he plays, and adds a line for that side', async () => {
    await openExplore();
    expect(readFirstSquare()).toBe('a8');
    await userEvent.click(screen.getByRole('button', { name: 'Side you play' }));
    expect(readFirstSquare()).toBe('h1');
    await playClassicalLine();
    await userEvent.click(screen.getByRole('button', { name: 'Add to my deck' }));
    expect(screen.getByText('Added to My lines, Black')).toBeTruthy();
    await vi.waitFor(async () => {
      expect(await listStoredDeckLineEvents(factory)).toContainEqual(
        expect.objectContaining({ kind: 'line-added', side: 'black' }),
      );
    });
  });

  it('lists My lines after the decks the app ships', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Opening decks' }));
    const shipped = screen.getByRole('button', { name: /^Albin Countergambit/ });
    const myLines = screen.getByRole('button', { name: /^My lines/ });
    expect(shipped.compareDocumentPosition(myLines)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
