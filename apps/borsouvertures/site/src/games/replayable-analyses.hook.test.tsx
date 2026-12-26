// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { Suspense } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import { appendDeckLineEvent } from '@/personal-deck/deck-line-log.store';
import { appendReviewEvent } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
import { stubDecksFetch } from '@/routes/trainer-page.test-utils';
import { setPlayerName } from '@/state/appState';
import { keepGameAnalyses } from './game-analyses.store';
import { buildAnalysis, buildPlayedGame, SCHOLAR_MATE_UCI } from './games.test-utils';
import { keepPlayedGames } from './played-games.store';
import { useReplayableAnalyses } from './replayable-analyses.hook';

const book = vi.hoisted(() => ({ readGameBookRequest: vi.fn(() => bookRequest) }));
const bookRequest = Promise.resolve(new Map());

vi.mock(import('./game-openings.setup'), async (importOriginal) => ({
  ...(await importOriginal()),
  readGameBookRequest: book.readGameBookRequest,
}));

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubDecksFetch([]);
});

function ShownAnalyses() {
  const analyses = useReplayableAnalyses();
  return analyses.map(({ blunders }) => `${String(blunders.length)} to replay`).join() || 'none';
}

// @FollowsBlueprint test-component-render
it('reads the book once a game is analysed, and follows his deck and his answers', async () => {
  setPlayerName('chesscom', 'invented-reader');
  const { container } = await act(async () =>
    render(
      <Suspense fallback="waiting">
        <ShownAnalyses />
      </Suspense>,
    ),
  );
  await vi.waitFor(() => expect(container.textContent).toBe('none'));
  expect(book.readGameBookRequest).not.toHaveBeenCalled();

  await act(async () => {
    await keepPlayedGames('invented-reader', [buildPlayedGame()]);
    await keepGameAnalyses([buildAnalysis({ grades: [] })]);
  });
  await vi.waitFor(() => expect(container.textContent).toBe('1 to replay'));

  act(() => {
    appendDeckLineEvent({
      id: '00000000-0000-4000-8000-000000000001',
      kind: 'line-added',
      side: 'black',
      movesUci: SCHOLAR_MATE_UCI,
      openingName: null,
      occurredAt: '2026-12-11T09:00:00.000Z',
      calendarDay: '2026-12-11',
      deviceId: '00000000-0000-4000-8000-000000000002',
      receivedAt: null,
    });
  });
  await vi.waitFor(() => expect(container.textContent).toBe('0 to replay'));

  act(() => {
    appendReviewEvent(
      buildReviewEvent(1, 'blunder:chesscom-live-1001-5', '2026-12-12T08:00:00.000Z'),
    );
  });
  await vi.waitFor(() => expect(container.textContent).toBe('1 to replay'));
});
