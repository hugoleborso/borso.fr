import type { ParseKeys } from 'i18next';

export type CoachAdviceKind =
  | 'flame-at-risk'
  | 'blunders-waiting'
  | 'goal-reached'
  | 'training-ahead'
  | 'games-ahead'
  | 'both-high'
  | 'gap-closed'
  | 'timeouts-in-good-positions'
  | 'many-timeouts'
  | 'hasty-blunders'
  | 'slow-start'
  | 'weak-skill'
  | 'welcome'
  | 'comeback'
  | 'greeting';

export type CoachMood = 'calm' | 'happy' | 'fired-up' | 'worried' | 'proud' | 'sleepy';

// @FollowsBlueprint core-lookup-table
export const WORDINGS_BY_ADVICE = {
  'flame-at-risk': [
    'coach.advice.flame-at-risk.first',
    'coach.advice.flame-at-risk.second',
    'coach.advice.flame-at-risk.third',
  ],
  'blunders-waiting': [
    'coach.advice.blunders-waiting.first',
    'coach.advice.blunders-waiting.second',
    'coach.advice.blunders-waiting.third',
  ],
  'goal-reached': [
    'coach.advice.goal-reached.first',
    'coach.advice.goal-reached.second',
    'coach.advice.goal-reached.third',
  ],
  'training-ahead': ['coach.advice.training-ahead.first', 'coach.advice.training-ahead.second'],
  'games-ahead': ['coach.advice.games-ahead.first', 'coach.advice.games-ahead.second'],
  'both-high': ['coach.advice.both-high.first', 'coach.advice.both-high.second'],
  'gap-closed': ['coach.advice.gap-closed.first', 'coach.advice.gap-closed.second'],
  'timeouts-in-good-positions': [
    'coach.advice.timeouts-in-good-positions.first',
    'coach.advice.timeouts-in-good-positions.second',
  ],
  'many-timeouts': ['coach.advice.many-timeouts.first', 'coach.advice.many-timeouts.second'],
  'hasty-blunders': ['coach.advice.hasty-blunders.first', 'coach.advice.hasty-blunders.second'],
  'slow-start': ['coach.advice.slow-start.first', 'coach.advice.slow-start.second'],
  'weak-skill': [
    'coach.advice.weak-skill.first',
    'coach.advice.weak-skill.second',
    'coach.advice.weak-skill.third',
  ],
  welcome: ['coach.advice.welcome.first', 'coach.advice.welcome.second'],
  comeback: [
    'coach.advice.comeback.first',
    'coach.advice.comeback.second',
    'coach.advice.comeback.third',
  ],
  greeting: [
    'coach.advice.greeting.first',
    'coach.advice.greeting.second',
    'coach.advice.greeting.third',
    'coach.advice.greeting.fourth',
    'coach.advice.greeting.fifth',
  ],
} as const satisfies Record<CoachAdviceKind, readonly ParseKeys[]>;

export type CoachAdviceKey = (typeof WORDINGS_BY_ADVICE)[CoachAdviceKind][number];

export const MOOD_BY_ADVICE = {
  'flame-at-risk': 'worried',
  'blunders-waiting': 'fired-up',
  'goal-reached': 'proud',
  'training-ahead': 'calm',
  'games-ahead': 'fired-up',
  'both-high': 'proud',
  'gap-closed': 'proud',
  'timeouts-in-good-positions': 'worried',
  'many-timeouts': 'worried',
  'hasty-blunders': 'calm',
  'slow-start': 'calm',
  'weak-skill': 'fired-up',
  welcome: 'happy',
  comeback: 'sleepy',
  greeting: 'happy',
} as const satisfies Record<CoachAdviceKind, CoachMood>;
