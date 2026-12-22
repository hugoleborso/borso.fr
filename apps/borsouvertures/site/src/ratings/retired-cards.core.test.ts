import { describe, expect, it } from 'vitest';
import strategyEntries from '../../../content/training/strategy.json';
import { countStreakDays } from '@/review/streak.core';
import { buildReviewEvent } from '@/review/review.test-utils';
import { projectPoints } from './points.core';
import { RETIRED_CARD_RATINGS } from './retired-cards.core';
import { projectSkillRatings } from './training-rating.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');
const EVENTS = [...RETIRED_CARD_RATINGS.keys()].map((cardId, index) =>
  buildReviewEvent(index + 1, cardId, '2026-03-19T08:00:00.000Z', 'recalled'),
);

// @FollowsBlueprint test-pure-unit
describe('RETIRED_CARD_RATINGS', () => {
  it('keeps the points, the streak and the rating a card gave before it left', () => {
    const withContent = projectPoints(EVENTS, RETIRED_CARD_RATINGS, NOW).total;
    expect(projectPoints(EVENTS, new Map(), NOW).total).toBe(withContent);
    expect(withContent).toBe(111);
    expect(countStreakDays(EVENTS, new Map(), '2026-03-20', NOW)).toBe(1);
    expect(projectSkillRatings(EVENTS, new Map(), NOW).get('strategy')).toEqual({
      rating: 1347,
      answerCount: 6,
    });
  });

  it('lists no card the content still holds', () => {
    const currentIds = strategyEntries.map((entry) => `strategy:${entry.id}`);
    expect(currentIds.filter((cardId) => RETIRED_CARD_RATINGS.has(cardId))).toEqual([]);
  });
});
