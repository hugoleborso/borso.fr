import { DefaultScheduler } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import { buildAnalysis, buildPlayedGame } from '@/games/games.test-utils';
import { buildPlayedGames } from '@/ratings/played-game.test-utils';
import { buildReviewEvent } from '@/review/review.test-utils';
import { type Scheduler, SCHEDULER_CONFIGURATION } from '@/review/scheduler.core';
import {
  type CoachSituationInput,
  projectCoachDay,
  projectCoachSituation,
  replayStatesBeforeToday,
} from './coach-day.core';

const scheduler: Scheduler = await DefaultScheduler({
  ...SCHEDULER_CONFIGURATION,
  learningSteps: [],
  relearningSteps: [],
});

const FRENCH = { openingId: 'french', openingName: 'French Defense', lineName: 'French Defense' };

function buildInput(change: Partial<CoachSituationInput> = {}): CoachSituationInput {
  return {
    events: [],
    foundOnReturn: null,
    pickedGoals: [],
    ratingByCardId: new Map(),
    games: [],
    analyses: [],
    statesBeforeToday: new Map(),
    now: new Date('2026-12-12T22:30:00.000Z'),
    utcOffsetMinutes: 60,
    openingByGameId: new Map(),
    openingByCardId: new Map(),
    ...change,
  };
}

function readSituation(change: Partial<CoachSituationInput> = {}) {
  const input = buildInput(change);
  return projectCoachSituation(input, projectCoachDay(input));
}

function answerWords(count: number, instant: string, prefix = 'w') {
  return Array.from({ length: count }, (_unused, index) =>
    buildReviewEvent(index, `word:${prefix}${index}`, instant, 'recalled', {
      id: `${prefix}${index}`,
    }),
  );
}

function hasReplayed(instant: string, cardId = 'blunder:a-1') {
  return readSituation({ events: [buildReviewEvent(1, cardId, instant)] }).hasReplayedBlunderToday;
}

// @FollowsBlueprint test-pure-unit
describe('replayStatesBeforeToday', () => {
  it('knows the cards answered before today, on the calendar of the reader', () => {
    const events = [
      buildReviewEvent(1, 'word:a', '2026-12-10T08:00:00.000Z'),
      buildReviewEvent(2, 'word:b', '2026-12-11T23:30:00.000Z', 'recalled', {
        calendarDay: '2026-12-12',
      }),
    ];
    const states = replayStatesBeforeToday(
      events,
      scheduler,
      new Date('2026-12-11T23:45:00.000Z'),
      60,
    );
    expect([...states.keys()]).toEqual(['word:a']);
  });
});

describe('projectCoachDay', () => {
  it('counts the points, the level and the missions of today', () => {
    const { today, progress } = projectCoachDay(
      buildInput({ events: answerWords(10, '2026-12-12T08:00:00.000Z') }),
    );
    expect(today).toBe('2026-12-12');
    expect(progress.goal).toEqual({ points: 70, goal: 100, isReached: false });
    expect(progress.level).toBe(2);
    expect(progress.missions).toHaveLength(3);
  });

  it('counts them against the goal he picked', () => {
    const pickedGoals = [{ fromDay: '2026-12-12', points: 250 }];
    const { progress } = projectCoachDay(buildInput({ pickedGoals }));
    expect(progress.goal).toEqual({ points: 0, goal: 250, isReached: false });
  });

  it('gives the bonus of the shared card ratings', () => {
    const events = answerWords(1, '2026-12-12T08:00:00.000Z');
    const { progress } = projectCoachDay(
      buildInput({ events, ratingByCardId: new Map([['word:w0', 1600]]) }),
    );
    expect(progress.goal.points).toBe(14);
  });

  it('waits for the blunders found before today, on the calendar of the reader', () => {
    const games = [buildPlayedGame()];
    const foundAt = (analysedAt: string) =>
      projectCoachDay(buildInput({ games, analyses: [buildAnalysis({ analysedAt })] }))
        .waitingBlunders;
    expect(foundAt('2026-12-11T22:59:00.000Z')).toBe(1);
    expect(foundAt('2026-12-11T23:00:00.000Z')).toBe(0);
    const orphan = buildAnalysis({ id: 'gone', analysedAt: '2026-12-11T08:00:00.000Z' });
    expect(projectCoachDay(buildInput({ games, analyses: [orphan] })).waitingBlunders).toBe(0);
  });
});

describe('projectCoachSituation', () => {
  it('reads a first visit', () => {
    const situation = readSituation();
    expect(situation).toMatchObject({
      today: '2026-12-12',
      localHour: 23,
      daysSinceLastAnswer: null,
      streakDays: 0,
      goal: { points: 0, goal: 100, isReached: false },
      waitingBlunders: 0,
      hasReplayedBlunderToday: false,
      gap: null,
      clockSignal: null,
      weakSkill: null,
    });
    expect(situation.nextMissionSkill).not.toBeNull();
  });

  it('counts the days since the last answer, whatever the order of the log', () => {
    const events = [
      ...answerWords(1, '2026-12-08T08:00:00.000Z', 'late'),
      ...answerWords(1, '2026-12-02T08:00:00.000Z', 'early'),
    ];
    expect(readSituation({ events }).daysSinceLastAnswer).toBe(4);
  });

  it('knows whether a blunder was replayed today', () => {
    expect(hasReplayed('2026-12-12T08:00:00.000Z')).toBe(true);
    expect(hasReplayed('2026-12-11T08:00:00.000Z')).toBe(false);
    expect(hasReplayed('2026-12-12T08:00:00.000Z', 'word:a')).toBe(false);
  });

  it('names the opening that does worse in the games than in training', () => {
    const games = buildPlayedGames(8, 'french', { outcome: 'lost' });
    const events = Array.from({ length: 8 }, (_unused, index) =>
      buildReviewEvent(index, `trap:french${index}`, '2026-12-10T08:00:00.000Z'),
    );
    const { gap } = readSituation({
      games,
      events,
      ratingByCardId: new Map(events.map((event) => [event.cardId, 1200])),
      openingByGameId: new Map(games.map((game) => [game.id, FRENCH])),
      openingByCardId: new Map(events.map((event) => [event.cardId, FRENCH])),
    });
    expect(gap).toEqual({ verdict: 'training-ahead', openingName: 'French Defense', gap: 267 });
  });

  it('reads the clock of the games', () => {
    const games = buildPlayedGames(20, 'rapid', { outcome: 'lost', ending: 'timeout' });
    expect(readSituation({ games }).clockSignal).toEqual({
      kind: 'many-timeouts',
      figure: 20,
      total: 20,
    });
  });

  it('has no next mission once they are all done', () => {
    const input = buildInput();
    const day = projectCoachDay(input);
    const missions = day.progress.missions.map((mission) => ({ ...mission, isDone: true }));
    const done = { ...day, progress: { ...day.progress, missions } };
    expect(projectCoachSituation(input, done).nextMissionSkill).toBeNull();
  });
});
