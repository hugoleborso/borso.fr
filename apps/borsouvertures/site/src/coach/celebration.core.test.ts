import { describe, expect, it } from 'vitest';
import {
  BURST_BY_CELEBRATION,
  listMissionsJustDone,
  listSummaryCelebrations,
  type ProgressSnapshot,
  projectProgressSnapshot,
  TITLE_KEY_BY_CELEBRATION,
} from './celebration.core';
import type { Mission } from './mission.core';

const WORDS_OPEN: Mission = { skill: 'words', targetCount: 8, doneCount: 2, isDone: false };
const WORDS_DONE: Mission = { skill: 'words', targetCount: 8, doneCount: 8, isDone: true };
const VISION_OPEN: Mission = { skill: 'vision', targetCount: 10, doneCount: 0, isDone: false };
const VISION_DONE: Mission = { skill: 'vision', targetCount: 10, doneCount: 10, isDone: true };
const PATTERNS_OPEN: Mission = {
  skill: 'patterns',
  targetCount: 6,
  doneCount: 0,
  isDone: false,
};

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
      projectProgressSnapshot({ total: 355, pointsByDay }, [WORDS_OPEN], [], '2026-03-10'),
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
      [],
      '2026-03-10',
    );
    expect(snapshot.bestEarlierDayPoints).toBe(0);
  });

  it('measures the goal and the flame against the goal he picked', () => {
    const pointsByDay = new Map([
      ['2026-03-09', 105],
      ['2026-03-10', 130],
    ]);
    const pickedGoals = [{ fromDay: '2026-03-10', points: 200 }];
    expect(
      projectProgressSnapshot({ total: 235, pointsByDay }, [], pickedGoals, '2026-03-10'),
    ).toMatchObject({ goal: { points: 130, goal: 200, isReached: false }, streakDays: 1 });
  });
});

describe('listSummaryCelebrations', () => {
  it('celebrates nothing when nothing was finished', () => {
    expect(listSummaryCelebrations(buildSnapshot(), buildDay(60, 0))).toEqual([]);
  });

  it('celebrates the level, the mission and the best day of one session, in that order', () => {
    const before = buildSnapshot({ bestEarlierDayPoints: 50 });
    const after = {
      ...before,
      level: 3,
      levelNameKey: 'progress.level-name.bishop',
      goal: buildGoal(60),
      missions: [WORDS_DONE, VISION_OPEN],
    } as const;
    expect(listSummaryCelebrations(before, after)).toEqual([
      { kind: 'level-gained', level: 3, levelNameKey: 'progress.level-name.bishop' },
      { kind: 'mission-done', count: 1 },
      { kind: 'personal-best', points: 60 },
    ]);
    expect(listSummaryCelebrations(after, after)).toEqual([]);
  });

  it('leaves out the goal, which the session already celebrated', () => {
    expect(listSummaryCelebrations(buildSnapshot(), buildDay(110, 0))).toEqual([]);
  });

  it('makes one celebration of several missions', () => {
    const missions = [WORDS_OPEN, VISION_OPEN, PATTERNS_OPEN];
    const after = buildSnapshot({ missions: [WORDS_DONE, VISION_DONE, PATTERNS_OPEN] });
    expect(listSummaryCelebrations(buildSnapshot({ missions }), after)).toEqual([
      { kind: 'mission-done', count: 2 },
    ]);
  });

  it('says the day is complete in place of its last mission', () => {
    const before = buildSnapshot({ missions: [WORDS_DONE, VISION_OPEN] });
    const allDone = buildSnapshot({ missions: [WORDS_DONE, VISION_DONE] });
    expect(listSummaryCelebrations(before, allDone)).toEqual([{ kind: 'all-missions-done' }]);
    expect(listSummaryCelebrations(allDone, allDone)).toEqual([]);
  });

  it('celebrates a best day once, when he passes it', () => {
    expect(listSummaryCelebrations(buildDay(110), buildDay(121))).toEqual([
      { kind: 'personal-best', points: 121 },
    ]);
    expect(listSummaryCelebrations(buildDay(110), buildDay(120))).toEqual([]);
    expect(listSummaryCelebrations(buildDay(121), buildDay(140))).toEqual([]);
    expect(listSummaryCelebrations(buildDay(0, 0), buildDay(60, 0))).toEqual([]);
  });
});

describe('BURST_BY_CELEBRATION', () => {
  it('throws confetti for a level and sparks for the day', () => {
    expect(BURST_BY_CELEBRATION).toEqual({
      'level-gained': 'confetti',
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
