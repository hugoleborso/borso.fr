import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { readDecksRequest } from '@/decks/decks-resource.setup';
import { readGameAnalysesRequest } from '@/games/game-analyses.store';
import { readPlayedGames, readPlayedGamesRequest } from '@/games/played-games.store';
import { openScreen } from '@/navigation/navigation.store';
import { readOpeningsRequest } from '@/openings/openingsResource';
import { readDeckLineLogRequest } from '@/personal-deck/deck-line-log.store';
import { listAnsweredSkills } from '@/ratings/card-ratings.core';
import { readCardRatingsRequest } from '@/ratings/card-ratings.setup';
import { readOpeningIndexRequest } from '@/ratings/opening-index.setup';
import { canCompareOpenings } from '@/ratings/opening-record.core';
import { readReviewLog, readReviewLogRequest } from '@/review/review-log.store';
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
  ]);
}

export async function openApplication(): Promise<void> {
  openScreen({ kind: 'coach' });
  await settleTheReadsCoachSuspendsOn();
  await act(() => {
    render(<OpeningTrainerPage />);
    return Promise.resolve();
  });
  await screen.findByRole('button', { name: /^(Let's go!|C'est parti !|Reload|Recharger)$/ });
}

export async function pressButton(name: string | RegExp): Promise<void> {
  const button = screen.getByRole('button', { name });
  await act(() => {
    button.click();
    return Promise.resolve();
  });
}

export async function selectExploreTab(): Promise<void> {
  await readOpeningsRequest();
  await pressButton('Train');
  await pressButton('Explore');
}

export async function selectDecksRow(): Promise<void> {
  await pressButton('Train');
  await pressButton('Opening decks');
}

export async function openDeckList(): Promise<void> {
  await selectDecksRow();
  act(() => {
    screen.getByRole('tab', { name: 'Decks' }).click();
  });
}

export async function startDailyReview(): Promise<void> {
  await selectDecksRow();
  await pressButton('Start');
}

export function playMove(uci: string): void {
  act(() => {
    reviewMachine.playMove(uci);
  });
}

export function readCount(label: string): string | null {
  return screen.getByText(label).nextElementSibling?.textContent ?? null;
}
