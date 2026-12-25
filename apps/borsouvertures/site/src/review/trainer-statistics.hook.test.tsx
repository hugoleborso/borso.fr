// @vitest-environment jsdom
import { deriveCalendarDay } from '@domain/calendar-day.core';
import { act, renderHook } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { Suspense } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import type { BuiltDeck } from '@/decks/deck.utils';
import { readUtcOffsetMinutes } from './review-effects.setup';
import { mergeIntoReviewLog, readReviewLogRequest } from './review-log.store';
import { buildReviewEvent } from './review.test-utils';
import { readSchedulerRequest } from './scheduler-resource.setup';
import { useTrainerStatistics } from './trainer-statistics.hook';

const DECKS: readonly BuiltDeck[] = [];
const ANSWERS_THAT_REACH_THE_GOAL = 20;

function buildAnswersOfToday() {
  const now = new Date();
  return Array.from({ length: ANSWERS_THAT_REACH_THE_GOAL }, (_unused, index) =>
    buildReviewEvent(index, `blunder:game-${index}-5`, now.toISOString(), 'recalled', {
      calendarDay: deriveCalendarDay(now, readUtcOffsetMinutes()),
    }),
  );
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  await Promise.all([readReviewLogRequest(), readSchedulerRequest()]);
});

// @FollowsBlueprint test-component-render
it('counts the answers given while the screen is open', async () => {
  const { result } = await act(async () => {
    const rendered = renderHook(() => useTrainerStatistics(DECKS), { wrapper: Suspense });
    await Promise.resolve();
    return rendered;
  });
  expect(result.current.streakDays).toBe(0);

  await act(async () => {
    await mergeIntoReviewLog(buildAnswersOfToday());
  });
  expect(result.current.streakDays).toBe(1);
});
