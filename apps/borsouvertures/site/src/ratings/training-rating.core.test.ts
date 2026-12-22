import { describe, expect, it } from 'vitest';
import type { ReviewOutcome } from '@domain/review-event.core';
import { buildReviewEvent } from '@/review/review.test-utils';
import type { Skill } from '@/training/training-card.types';
import { SKILLS } from './card-skill.core';
import {
  findWeakSkill,
  isRatingProvisional,
  listCountedAnswers,
  listReplayedAnswers,
  measureSkillWeaknesses,
  projectNextStanding,
  projectOpeningRatings,
  projectSkillRating,
  projectSkillRatings,
  type TrainingStanding,
} from './training-rating.core';

const NOW = new Date('2026-03-20T12:00:00.000Z');

function answer(sequence: number, cardId: string, day: string, outcome: ReviewOutcome) {
  return buildReviewEvent(sequence, cardId, `${day}T08:00:00.000Z`, outcome);
}

function buildRatings(standings: Partial<Record<Skill, TrainingStanding>>) {
  return new Map(
    SKILLS.map((skill) => ({ skill, standing: standings[skill] })).flatMap(({ skill, standing }) =>
      standing === undefined ? [] : [[skill, standing] as const],
    ),
  );
}

function buildTwoSkills(rating: number) {
  return buildRatings({
    tactics: { rating: 1400, answerCount: 9 },
    words: { rating, answerCount: 9 },
  });
}

// @FollowsBlueprint test-pure-unit
describe('projectNextStanding', () => {
  it('moves by half of 40 on a card of his own level', () => {
    const standing = { rating: 1200, answerCount: 0 };
    expect(projectNextStanding(standing, 1200, true)).toEqual({ rating: 1220, answerCount: 1 });
    expect(projectNextStanding(standing, 1200, false)).toEqual({ rating: 1180, answerCount: 1 });
  });

  it('expects one recall in eleven of a card 400 points harder', () => {
    const next = projectNextStanding({ rating: 1200, answerCount: 0 }, 1600, true);
    expect(next.rating).toBeCloseTo(1200 + (40 * 10) / 11, 6);
  });

  it('keeps the step of 40 for the twentieth answer and halves it for the next', () => {
    expect(projectNextStanding({ rating: 1200, answerCount: 19 }, 1200, true).rating).toBe(1220);
    expect(projectNextStanding({ rating: 1200, answerCount: 20 }, 1200, true).rating).toBe(1210);
  });
});

describe('listCountedAnswers', () => {
  it('keeps the first answer of a card on a day, in the order of the answers', () => {
    const second = buildReviewEvent(1, 'word:a', '2026-03-01T09:00:00.000Z', 'recalled');
    const first = buildReviewEvent(2, 'word:a', '2026-03-01T08:00:00.000Z', 'missed');
    const other = buildReviewEvent(3, 'word:b', '2026-03-01T10:00:00.000Z', 'recalled');
    const nextDay = buildReviewEvent(4, 'word:a', '2026-03-02T08:00:00.000Z', 'recalled');
    expect(listCountedAnswers([nextDay, other, second, first], NOW)).toEqual([
      first,
      other,
      nextDay,
    ]);
  });
});

describe('listCountedAnswers, on a replayed game', () => {
  it('keeps the first event of a game ever, whatever the day, the device and the order', () => {
    const laptop = buildReviewEvent(1, 'game:x', '2026-03-03T08:00:00.000Z', 'recalled');
    const phone = buildReviewEvent(2, 'game:x', '2026-03-02T08:00:00.000Z', 'recalled');
    const otherGame = buildReviewEvent(3, 'game:y', '2026-03-04T08:00:00.000Z', 'recalled');
    expect(listCountedAnswers([laptop, otherGame, phone], NOW)).toEqual([phone, otherGame]);
  });
});

describe('listReplayedAnswers', () => {
  it('weighs a blunder like a card of the rating he has when he answers', () => {
    const events = [
      answer(1, 'blunder:a', '2026-03-01', 'recalled'),
      answer(2, 'blunder:b', '2026-03-02', 'missed'),
    ];
    const ratings = new Map([['blunder:a', 2000]]);
    expect(
      listReplayedAnswers(events, ratings, NOW).map(({ cardRating, standingAfter }) => [
        cardRating,
        standingAfter.rating,
      ]),
    ).toEqual([
      [1200, 1220],
      [1220, 1200],
    ]);
  });

  it('carries the standing of each skill apart, and leaves it still on an unrated card', () => {
    const events = [
      answer(1, 'tactic:a', '2026-03-01', 'recalled'),
      answer(2, 'word:a', '2026-03-02', 'missed'),
      answer(3, 'tactic:unrated', '2026-03-03', 'recalled'),
      answer(4, 'tactic:b', '2026-03-04', 'missed'),
    ];
    const ratings = new Map([
      ['tactic:a', 1200],
      ['word:a', 1200],
      ['tactic:b', 1220],
    ]);
    const start = { rating: 1200, answerCount: 0 };
    const afterFirst = { rating: 1220, answerCount: 1 };
    expect(listReplayedAnswers(events, ratings, NOW)).toEqual([
      { event: events[0], cardRating: 1200, standingBefore: start, standingAfter: afterFirst },
      {
        event: events[1],
        cardRating: 1200,
        standingBefore: start,
        standingAfter: { rating: 1180, answerCount: 1 },
      },
      { event: events[2], cardRating: null, standingBefore: afterFirst, standingAfter: afterFirst },
      {
        event: events[3],
        cardRating: 1220,
        standingBefore: afterFirst,
        standingAfter: { rating: 1200, answerCount: 2 },
      },
    ]);
  });
});

describe('projectSkillRating', () => {
  it('starts at 1200 with no answer', () => {
    expect(projectSkillRating([], new Map(), NOW)).toEqual({ rating: 1200, answerCount: 0 });
  });

  it('replays the answers, rounds the rating and skips a card with no known rating', () => {
    const events = [
      answer(2, 'tactic:b', '2026-03-02', 'missed'),
      answer(1, 'tactic:a', '2026-03-01', 'recalled'),
      answer(3, 'tactic:gone', '2026-03-03', 'recalled'),
    ];
    const ratings = new Map([
      ['tactic:a', 1600],
      ['tactic:b', 1236],
    ]);
    expect(projectSkillRating(events, ratings, NOW)).toEqual({ rating: 1216, answerCount: 2 });
  });

  it('rates the blunders from the log alone', () => {
    const events = [answer(1, 'blunder:a', '2026-03-01', 'recalled')];
    expect(projectSkillRating(events, new Map(), NOW)).toEqual({ rating: 1220, answerCount: 1 });
  });

  it('counts one answer when a card is answered twice in a day', () => {
    const events = [
      buildReviewEvent(1, 'word:a', '2026-03-01T08:00:00.000Z', 'missed'),
      buildReviewEvent(2, 'word:a', '2026-03-01T08:05:00.000Z', 'recalled'),
    ];
    expect(projectSkillRating(events, new Map([['word:a', 1200]]), NOW)).toEqual({
      rating: 1180,
      answerCount: 1,
    });
  });
});

describe('projectSkillRatings', () => {
  it('gives every skill its own rating', () => {
    const events = [answer(1, 'tactic:a', '2026-03-01', 'recalled')];
    const ratings = projectSkillRatings(events, new Map([['tactic:a', 1200]]), NOW);
    expect(ratings.size).toBe(9);
    expect(ratings.get('tactics')).toEqual({ rating: 1220, answerCount: 1 });
    expect(ratings.get('words')).toEqual({ rating: 1200, answerCount: 0 });
  });
});

describe('projectOpeningRatings', () => {
  it('groups the answers by opening and leaves out a card of no opening', () => {
    const events = [
      answer(1, 'trap:a', '2026-03-01', 'recalled'),
      answer(2, 'trap:b', '2026-03-01', 'missed'),
      answer(3, 'trap:c', '2026-03-01', 'missed'),
    ];
    const ratings = new Map(events.map((event) => [event.cardId, 1200]));
    const openings = new Map([
      ['trap:a', 'sicilian'],
      ['trap:b', 'french'],
    ]);
    expect([...projectOpeningRatings(events, ratings, openings, NOW)]).toEqual([
      ['sicilian', { rating: 1220, answerCount: 1 }],
      ['french', { rating: 1180, answerCount: 1 }],
    ]);
  });
});

describe('isRatingProvisional', () => {
  it('is provisional under 5 answers', () => {
    expect(isRatingProvisional({ rating: 1200, answerCount: 4 })).toBe(true);
    expect(isRatingProvisional({ rating: 1200, answerCount: 5 })).toBe(false);
  });
});

describe('measureSkillWeaknesses', () => {
  it('measures each known skill under the average of the known ones', () => {
    const ratings = buildRatings({
      tactics: { rating: 1400, answerCount: 9 },
      words: { rating: 1201, answerCount: 5 },
      vision: { rating: 400, answerCount: 4 },
    });
    expect([...measureSkillWeaknesses(ratings)]).toEqual([
      ['tactics', 0],
      ['words', 100],
    ]);
  });
});

describe('findWeakSkill', () => {
  it('finds the skill furthest under the average, from 100 points', () => {
    const ratings = buildRatings({
      tactics: { rating: 1600, answerCount: 9 },
      words: { rating: 1200, answerCount: 9 },
      vision: { rating: 1100, answerCount: 9 },
    });
    expect(findWeakSkill(ratings)).toEqual({ skill: 'vision', pointsBelow: 200 });
  });

  it('finds a skill exactly 100 points under and none at 99', () => {
    expect(findWeakSkill(buildTwoSkills(1200))).toEqual({ skill: 'words', pointsBelow: 100 });
    expect(findWeakSkill(buildTwoSkills(1202))).toBeNull();
  });
});
