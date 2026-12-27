import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import {
  buildExampleDocument,
  buildNameDeck,
  EXAMPLE_NAME_CARD,
  EXAMPLE_TRAP_CARD,
} from '@/decks/deck.test-utils';
import type { DecksDocument, NameCard } from '@/decks/deck.utils';
import { readDecksRequest } from '@/decks/decks-resource.setup';
import { readGameAnalysesRequest } from '@/games/game-analyses.store';
import {
  readGameBookRequest,
  readOpeningIndexRequest as readGameOpeningsRequest,
} from '@/games/game-openings.setup';
import { readPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { loadBookOfAnalyses } from '@/games/replayable-analyses.setup';
import { openScreen } from '@/navigation/navigation.store';
import { readOpeningsRequest } from '@/openings/openingsResource';
import { readDeckLineLogRequest } from '@/personal-deck/deck-line-log.store';
import { readCardRatingsRequest } from '@/ratings/card-ratings.setup';
import { listAnsweredSkills } from '@/ratings/card-ratings.core';
import { readOpeningIndexRequest } from '@/ratings/opening-index.setup';
import { canCompareOpenings } from '@/ratings/opening-record.core';
import { readReviewLog, readReviewLogRequest } from '@/review/review-log.store';
import { linePassMachine } from '@/review/line-pass-machine.setup';
import { reviewMachine } from '@/review/review-machine.setup';
import { readSchedulerRequest } from '@/review/scheduler-resource.setup';
import { OpeningTrainerPage } from './OpeningTrainerPage';

const BOARD_SQUARE_PX = 40;

const SMALL_OPENINGS_DOCUMENT = [
  {
    id: 'italian',
    name: 'Italian Game',
    ecoCodes: ['C50'],
    variations: [
      {
        id: 'main',
        name: 'Main',
        lines: [
          {
            id: 'classical',
            name: 'Classical',
            eco: 'C50',
            movesSan: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
            movesUci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'],
          },
        ],
      },
    ],
  },
];

const STUBBED_DOCUMENTS: Readonly<Record<string, unknown>> = {
  '/openings.json': SMALL_OPENINGS_DOCUMENT,
};

export function stubDecksFetch(body: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const document = url === '/decks.json' ? body : STUBBED_DOCUMENTS[url];
      return Promise.resolve(
        document === undefined ? new Response('', { status: 404 }) : Response.json(document),
      );
    }),
  );
}

export function stubBoardGeometry(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, BOARD_SQUARE_PX, BOARD_SQUARE_PX),
  );
}

async function settleTheReadsCoachSuspendsOn(): Promise<void> {
  await Promise.all([
    readDecksRequest(),
    readReviewLogRequest(),
    readDeckLineLogRequest(),
    readSchedulerRequest(),
    readPlayedGamesRequest(),
    readGameAnalysesRequest(),
  ]);
  const { events } = readReviewLog();
  await Promise.all([
    readCardRatingsRequest(listAnsweredSkills(events)),
    readOpeningIndexRequest(canCompareOpenings(readPlayedGames(), events)),
    loadBookOfAnalyses(),
  ]);
}

export async function openApplication(): Promise<void> {
  openScreen({ kind: 'coach' });
  await settleTheReadsCoachSuspendsOn();
  await act(() => {
    render(<OpeningTrainerPage />);
    return Promise.resolve();
  });
  await screen.findByRole('button', { name: /^(Let's go!|C'est parti\s!|Reload|Recharger)$/ });
}

export async function pressButton(name: string | RegExp): Promise<void> {
  await act(() => userEvent.click(screen.getByRole('button', { name })));
}

const HOLDS_A_BAR =
  /(?:^|[\s:])-?(?:relative|absolute|sticky|transform|translate|scale|rotate|animate|filter|backdrop|perspective|will-change|contain|@container|\[container|\[transform)/;

export function listHoldersBelowTheRoot(bar: Element | null): string[] {
  const holders: string[] = [];
  let parent = bar?.parentElement;
  while (parent?.matches('[data-app-scroll]') === false) {
    if (HOLDS_A_BAR.test(parent.className)) holders.push(parent.className);
    parent = parent.parentElement;
  }
  if (!parent) throw new Error('the bar is outside the shell');
  return holders;
}

export async function selectExploreTab(): Promise<void> {
  await readOpeningsRequest();
  await pressButton('Train');
  await pressButton('Explore');
}

export async function selectGamesTab(): Promise<void> {
  await Promise.all([readGameBookRequest(), readGameOpeningsRequest()]);
  await pressButton('Games');
}

export async function selectDecksRow(): Promise<void> {
  await pressButton('Train');
  await pressButton('Opening decks');
}

export async function openDeckList(): Promise<void> {
  await selectDecksRow();
  await act(() => userEvent.click(screen.getByRole('tab', { name: 'Decks' })));
}

export function playMove(uci: string): void {
  act(() => {
    reviewMachine.playMove(uci);
  });
}

const PASS_PHASES_THAT_TAKE_A_MOVE = new Set(['asking', 'correcting']);

export async function playLineMoves(moves: readonly string[]): Promise<void> {
  for (const uci of moves) {
    await vi.waitFor(() => {
      const { phase } = linePassMachine.getSnapshot();
      if (!PASS_PHASES_THAT_TAKE_A_MOVE.has(phase)) throw new Error(`the pass is ${phase}`);
    }, PASS_WAIT);
    act(() => {
      linePassMachine.playMove(uci);
    });
  }
}

const PASS_WAIT = { timeout: 5000, interval: 20 };
const SHORT_LINE_PLIES = 4;

export const SHORT_LINE_MOVES = ['d7d5', 'e7e5'];

function buildNameCards(count: number): NameCard[] {
  return Array.from({ length: count }, (_card, index) => ({
    ...EXAMPLE_NAME_CARD,
    cardId: `${EXAMPLE_NAME_CARD.cardId.slice(0, -1)}${'abcdefgh'[index] ?? ''}3`,
  }));
}

interface ShortDocumentSetup {
  nameCount?: number;
  hasTrap?: boolean;
}

export function buildShortDocument({
  nameCount = 0,
  hasTrap = false,
}: ShortDocumentSetup = {}): DecksDocument {
  const document = buildExampleDocument();
  const decks = document.decks.map((deck) => ({
    ...deck,
    lines: deck.lines.slice(0, 1).flatMap((line) =>
      ['Main line', 'Second line'].map((name) => ({
        name,
        movesSan: line.movesSan.slice(0, SHORT_LINE_PLIES),
        movesUci: line.movesUci.slice(0, SHORT_LINE_PLIES),
      })),
    ),
    cards: hasTrap ? [...deck.cards, EXAMPLE_TRAP_CARD] : deck.cards,
  }));
  const names = nameCount === 0 ? [] : [buildNameDeck(buildNameCards(nameCount))];
  return { ...document, decks: [...decks, ...names] };
}

export function readCount(label: string): string | null {
  return screen.getByText(label).nextElementSibling?.textContent ?? null;
}

export function readLineEnd(): string | null | undefined {
  return screen.getByText(/^You knew/).closest('[role="status"]')?.textContent;
}
