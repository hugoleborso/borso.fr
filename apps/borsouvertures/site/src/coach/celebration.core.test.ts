import { describe, expect, it } from 'vitest';
import {
  BURST_BY_CELEBRATION,
  listMissionsJustDone,
  type ProgressSnapshot,
  readCelebrationValues,
  projectProgressSnapshot,
  selectCelebration,
  selectSummaryCelebration,
  TITLE_KEY_BY_CELEBRATION,
} from './celebration.core';
import type { Mission } from './mission.core';

const WORDS_OPEN: Mission = { skill: 'words', targetCount: 8, doneCount: 2, isDone: false };
const WORDS_DONE: Mission = { skill: 'words', targetCount: 8, doneCount: 8, isDone: true };
const VISION_OPEN: Mission = { skill: 'vision', targetCount: 10, doneCount: 0, isDone: false };
const VISION_DONE: Mission = { skill: 'vision', targetCount: 10, doneCount: 10, isDone: true };

function buildGoal(points: number) {
  return { points, goal: 100, isReached: points >= 100 };
}

function buildSnapshot(overrides: Partial<ProgressSnapshot> = {}): ProgressSnapshot {
  return {
    level: 2,
    levelNameKey: 'progress.level-name.knight',
    goal: buildGoal(40),
    streakDays: 3,
    bestEarlierDayPoints: 0,
    missions: [WORDS_OPEN, VISION_OPEN],
    ...overrides,
  };
}

function buildDay(points: number, bestEarlierDayPoints = 120) {
  return buildSnapshot({ goal: buildGoal(points), bestEarlierDayPoints });
}

// @FollowsBlueprint test-pure-unit
describe('projectProgressSnapshot', () => {
  it('reads the level, the goal, the flame and the best day before today', () => {
    const pointsByDay = new Map([
      ['2026-03-08', 120],
      ['2026-03-09', 105],
      ['2026-03-10', 130],
    ]);
    expect(
      projectProgressSnapshot({ total: 355, pointsByDay }, [WORDS_OPEN], '2026-03-10'),
    ).toEqual({
      level: 3,
      levelNameKey: 'progress.level-name.bishop',
      goal: buildGoal(130),
      streakDays: 3,
      bestEarlierDayPoints: 120,
      missions: [WORDS_OPEN],
    });
  });

  it('has no best day before the first one', () => {
    const snapshot = projectProgressSnapshot(
      { total: 0, pointsByDay: new Map() },
      [],
      '2026-03-10',
    );
    expect(snapshot.bestEarlierDayPoints).toBe(0);
  });
});

describe('selectCelebration', () => {
  it('celebrates nothing when nothing was finished', () => {
    const after = buildSnapshot({ goal: buildGoal(60) });
    expect(selectCelebration(buildSnapshot(), after)).toBeNull();
  });

  it('puts a level before everything', () => {
    const after = buildSnapshot({
      level: 3,
      levelNameKey: 'progress.level-name.bishop',
      goal: buildGoal(120),
      missions: [WORDS_DONE, VISION_DONE],
    });
    expect(selectCelebration(buildSnapshot(), after)).toEqual({
      kind: 'level-gained',
      level: 3,
      levelNameKey: 'progress.level-name.bishop',
    });
  });

  it('celebrates the goal and the flame once', () => {
    const reached = buildSnapshot({ goal: buildGoal(100), streakDays: 4 });
    expect(selectCelebration(buildSnapshot(), reached)).toEqual({
      kind: 'goal-reached',
      points: 100,
      streakDays: 4,
    });
    expect(selectCelebration(reached, reached)).toBeNull();
  });

  it('celebrates the last mission of the day, then a single one', () => {
    const before = buildSnapshot({ missions: [WORDS_DONE, VISION_OPEN] });
    const allDone = buildSnapshot({ missions: [WORDS_DONE, VISION_DONE] });
    expect(selectCelebration(before, allDone)).toEqual({ kind: 'all-missions-done' });
    expect(selectCelebration(allDone, allDone)).toBeNull();
    expect(selectCelebration(buildSnapshot(), before)).toEqual({
      kind: 'mission-done',
      skill: 'words',
    });
    expect(selectCelebration(before, before)).toBeNull();
  });

  it('celebrates a best day once, when he passes it', () => {
    expect(selectCelebration(buildDay(110), buildDay(121))).toEqual({
      kind: 'personal-best',
      points: 121,
    });
    expect(selectCelebration(buildDay(110), buildDay(120))).toBeNull();
    expect(selectCelebration(buildDay(121), buildDay(140))).toBeNull();
    expect(selectCelebration(buildDay(0, 0), buildDay(60, 0))).toBeNull();
  });

  it('puts a best day before a single mission', () => {
    const before = buildSnapshot({ bestEarlierDayPoints: 50 });
    const after = { ...before, goal: buildGoal(60), missions: [WORDS_DONE, VISION_OPEN] };
    expect(selectCelebration(before, after)?.kind).toBe('personal-best');
  });
});

describe('readCelebrationValues', () => {
  it('counts the days of the flame, and hands the rest over as it is', () => {
    expect(readCelebrationValues({ kind: 'goal-reached', points: 104, streakDays: 4 })).toEqual({
      points: 104,
      count: 4,
    });
    expect(readCelebrationValues({ kind: 'personal-best', points: 150 })).toEqual({
      kind: 'personal-best',
      points: 150,
    });
  });
});

describe('BURST_BY_CELEBRATION', () => {
  it('throws confetti for a level and sparks for the day', () => {
    expect(BURST_BY_CELEBRATION).toEqual({
      'level-gained': 'confetti',
      'goal-reached': 'sparks',
      'all-missions-done': 'sparks',
      'personal-best': 'none',
      'mission-done': 'none',
    });
  });
});

describe('TITLE_KEY_BY_CELEBRATION', () => {
  it('titles every celebration', () => {
    expect(TITLE_KEY_BY_CELEBRATION).toEqual({
      'level-gained': 'coach.celebration.level-gained',
      'goal-reached': 'coach.celebration.goal-reached',
      'all-missions-done': 'coach.celebration.all-missions-done',
      'personal-best': 'coach.celebration.personal-best',
      'mission-done': 'coach.celebration.mission-done',
    });
  });
});

describe('listMissionsJustDone', () => {
  it('keeps the missions finished between two looks', () => {
    const before = buildSnapshot({ missions: [WORDS_DONE, VISION_OPEN] });
    const after = buildSnapshot({ missions: [WORDS_DONE, VISION_DONE] });
    expect(listMissionsJustDone(before, after)).toEqual([VISION_DONE]);
    expect(listMissionsJustDone(after, after)).toEqual([]);
    expect(listMissionsJustDone(before, before)).toEqual([]);
  });
});

describe('selectSummaryCelebration', () => {
  it('leaves out the goal, which the session already celebrated', () => {
    expect(selectSummaryCelebration(buildSnapshot(), buildDay(110, 0))).toBeNull();
  });

  it('still says the best day, the level and the mission', () => {
    expect(selectSummaryCelebration(buildDay(40), buildDay(130))).toEqual({
      kind: 'personal-best',
      points: 130,
    });
    expect(selectSummaryCelebration(buildSnapshot(), buildSnapshot({ level: 3 }))).toEqual({
      kind: 'level-gained',
      level: 3,
      levelNameKey: 'progress.level-name.knight',
    });
    expect(
      selectSummaryCelebration(
        buildSnapshot(),
        buildSnapshot({ goal: buildGoal(110), missions: [WORDS_DONE, VISION_OPEN] }),
      ),
    ).toEqual({ kind: 'mission-done', skill: 'words' });
  });
});
