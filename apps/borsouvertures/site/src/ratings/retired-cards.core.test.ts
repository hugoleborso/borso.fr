import { describe, expect, it } from 'vitest';
import endgameEntries from '../../../content/training/endgames.json';
import patternEntries from '../../../content/training/patterns.json';
import strategyEntries from '../../../content/training/strategy.json';
import wordEntries from '../../../content/training/words.json';
import { countStreakDays } from '@/review/streak.core';
import { buildReviewEvent } from '@/review/review.test-utils';
import { projectPoints } from './points.core';
import { RETIRED_CARD_RATINGS } from './retired-cards.core';
import { projectSkillRatings } from './training-rating.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');
const EVENTS = [...RETIRED_CARD_RATINGS.keys()].map((cardId, index) =>
  buildReviewEvent(index + 1, cardId, '2026-03-19T08:00:00.000Z', 'recalled'),
);
const CONTENT_CARD_IDS = [
  ...endgameEntries.map((entry) => `endgame:${entry.id}`),
  ...patternEntries.map((entry) => `pattern:${entry.id}`),
  ...strategyEntries.map((entry) => `strategy:${entry.id}`),
  ...wordEntries.map((entry) => `word:${entry.id}`),
];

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
    expect(CONTENT_CARD_IDS.filter((cardId) => RETIRED_CARD_RATINGS.has(cardId))).toEqual([]);
  });

  it('rates every card ever shipped, so a line may join this snapshot and never leave it', async () => {
    const ratedIds = [...CONTENT_CARD_IDS, ...RETIRED_CARD_RATINGS.keys()].toSorted();
    await expect(`${ratedIds.join('\n')}\n`).toMatchFileSnapshot(
      './__snapshots__/rated-card-ids.txt',
    );
  });
});
