// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { Suspense } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import { mergeIntoReviewLog, readReviewLogRequest } from '@/review/review-log.store';
import { buildReviewEvent } from '@/review/review.test-utils';
import { useLevel, useSkillRatings } from './skill-ratings.hook';

function useRatingsAndLevel() {
  return { ratings: useSkillRatings(), points: useLevel().total };
}

beforeAll(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  await readReviewLogRequest();
});

// @FollowsBlueprint test-component-render
it('counts an answer given while the screen is open', async () => {
  const { result } = await act(async () => {
    const rendered = renderHook(useRatingsAndLevel, { wrapper: Suspense });
    await Promise.resolve();
    return rendered;
  });
  expect(result.current.points).toBe(0);
  expect(result.current.ratings.get('blunders')?.answerCount).toBe(0);

  await act(async () => {
    await mergeIntoReviewLog([buildReviewEvent(1, 'blunder:game-1-5', new Date().toISOString())]);
  });
  expect(result.current.points).toBeGreaterThan(0);
  expect(result.current.ratings.get('blunders')?.answerCount).toBe(1);
});
