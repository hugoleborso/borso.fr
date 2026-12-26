import { describe, expect, it } from 'vitest';
import { type CoachSituation, composeCoachAdvice } from './coach-advice.core';

const DAY_OF_THE_FIRST_CHOICE = '1970-01-01';
const REACHED = { points: 110, goal: 100, isReached: true };

function buildSituation(overrides: Partial<CoachSituation> = {}): CoachSituation {
  return {
    today: DAY_OF_THE_FIRST_CHOICE,
    localHour: 9,
    daysSinceLastAnswer: 1,
    streakDays: 0,
    goal: { points: 30, goal: 100, isReached: false },
    waitingBlunders: 0,
    hasReplayedBlunderToday: false,
    gap: null,
    clockSignal: null,
    weakSkill: null,
    nextMissionSkill: 'words',
    ...overrides,
  };
}

const GAP = { verdict: 'training-ahead', openingName: 'French Defense', gap: 140 } as const;
const CLOCK = { kind: 'many-timeouts', figure: 6, total: 50 } as const;
const WEAK = { skill: 'endgames', pointsBelow: 130 } as const;

// @FollowsBlueprint test-pure-unit
describe('composeCoachAdvice', () => {
  it('warns in the evening that the flame needs the missing points', () => {
    const evening = { localHour: 18, streakDays: 6, waitingBlunders: 4 };
    expect(composeCoachAdvice(buildSituation(evening))).toEqual({
      kind: 'flame-at-risk',
      mood: 'worried',
      textKey: 'coach.advice.flame-at-risk.first',
      values: { count: 70, days: 6 },
      action: { kind: 'skill', skill: 'words' },
    });
  });

  it.each([
    ['before 18:00', { localHour: 17, streakDays: 6 }],
    ['with no flame', { localHour: 20, streakDays: 0 }],
  ])('does not warn %s', (_name, overrides) => {
    expect(composeCoachAdvice(buildSituation(overrides)).kind).toBe('greeting');
  });

  it('is proud once the goal is reached, even in the evening', () => {
    const situation = buildSituation({ localHour: 20, streakDays: 7, goal: REACHED, gap: GAP });
    expect(composeCoachAdvice(situation)).toEqual({
      kind: 'goal-reached',
      mood: 'proud',
      textKey: 'coach.advice.goal-reached.first',
      values: { points: 110, count: 7 },
      action: { kind: 'none' },
    });
  });

  it('sends him to his blunders before the rest, until he replayed one today', () => {
    const situation = buildSituation({ waitingBlunders: 2, goal: REACHED });
    expect(composeCoachAdvice(situation)).toEqual({
      kind: 'blunders-waiting',
      mood: 'fired-up',
      textKey: 'coach.advice.blunders-waiting.first',
      values: { count: 2 },
      action: { kind: 'skill', skill: 'blunders' },
    });
    expect(composeCoachAdvice({ ...situation, hasReplayedBlunderToday: true }).kind).toBe(
      'goal-reached',
    );
  });

  it.each([
    ['training-ahead', 140, 'calm', { kind: 'games' }],
    ['games-ahead', -140, 'fired-up', { kind: 'skill', skill: 'openings' }],
    ['both-high', 140, 'proud', { kind: 'none' }],
    ['gap-closed', -140, 'proud', { kind: 'none' }],
  ] as const)('reads the gap %s', (verdict, gap, mood, action) => {
    const situation = buildSituation({ gap: { ...GAP, verdict, gap } });
    expect(composeCoachAdvice(situation)).toEqual({
      kind: verdict,
      mood,
      textKey: `coach.advice.${verdict}.first`,
      values: { opening: 'French Defense', gap: 140 },
      action,
    });
  });

  it('says nothing of a balanced gap', () => {
    const situation = buildSituation({ gap: { ...GAP, verdict: 'balanced' } });
    expect(composeCoachAdvice(situation).kind).toBe('greeting');
  });

  it.each([
    ['timeouts-in-good-positions', 'worried', { kind: 'games' }],
    ['many-timeouts', 'worried', { kind: 'skill', skill: 'tactics' }],
    ['hasty-blunders', 'calm', { kind: 'skill', skill: 'reflex' }],
    ['slow-start', 'calm', { kind: 'skill', skill: 'openings' }],
  ] as const)('gives the figure of the clock signal %s', (kind, mood, action) => {
    const situation = buildSituation({ clockSignal: { ...CLOCK, kind } });
    expect(composeCoachAdvice(situation)).toEqual({
      kind,
      mood,
      textKey: `coach.advice.${kind}.first`,
      values: { figure: 6, total: 50 },
      action,
    });
  });

  it('points at the weak skill', () => {
    expect(composeCoachAdvice(buildSituation({ weakSkill: WEAK }))).toEqual({
      kind: 'weak-skill',
      mood: 'fired-up',
      textKey: 'coach.advice.weak-skill.first',
      values: { skill: 'endgames', gap: 130 },
      action: { kind: 'skill', skill: 'endgames' },
    });
  });

  it('takes the gap, the clock and the weak skill in turn, one a day', () => {
    const days = ['1970-01-01', '1970-01-02', '1970-01-03', '1970-01-04'];
    const kinds = days.map(
      (today) =>
        composeCoachAdvice(buildSituation({ today, gap: GAP, clockSignal: CLOCK, weakSkill: WEAK }))
          .kind,
    );
    expect(kinds).toEqual(['training-ahead', 'many-timeouts', 'weak-skill', 'training-ahead']);
  });

  it.each([
    [null, 'welcome', 'happy', {}],
    [0, 'greeting', 'happy', {}],
    [2, 'greeting', 'happy', {}],
    [3, 'comeback', 'sleepy', { count: 3 }],
  ])('greets a reader last seen %s days ago', (daysSinceLastAnswer, kind, mood, values) => {
    expect(composeCoachAdvice(buildSituation({ daysSinceLastAnswer }))).toEqual({
      kind,
      mood,
      textKey: `coach.advice.${kind}.first`,
      values,
      action: { kind: 'skill', skill: 'words' },
    });
  });

  it('starts nothing when no mission is left', () => {
    expect(composeCoachAdvice(buildSituation({ nextMissionSkill: null })).action).toEqual({
      kind: 'none',
    });
  });

  it.each([
    ['in the day', {}],
    ['in the evening, with a flame', { localHour: 20, streakDays: 3 }],
    ['with something to say', { gap: GAP, clockSignal: CLOCK, weakSkill: WEAK }],
  ])('never says the day is over %s, when the missions are done and not the goal', (_when, now) => {
    const goal = { points: 130, goal: 300, isReached: false };
    const situation = buildSituation({ ...now, goal, nextMissionSkill: null });
    expect(composeCoachAdvice(situation).kind).not.toBe('goal-reached');
    const reached = { ...goal, goal: 100, isReached: true };
    expect(composeCoachAdvice({ ...situation, goal: reached }).kind).toBe('goal-reached');
  });

  it('never says the same words two days in a row', () => {
    const today = composeCoachAdvice(buildSituation());
    const tomorrow = composeCoachAdvice(buildSituation({ today: '1970-01-02' }));
    expect(today.textKey).toBe('coach.advice.greeting.first');
    expect(tomorrow.textKey).toBe('coach.advice.greeting.second');
  });
});
