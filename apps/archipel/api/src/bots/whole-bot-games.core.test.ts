import { describe, expect, it } from 'vitest';
import {
  type BotGameCase,
  listStyledBots,
  makeBotSettings,
  playBotGame,
  RECORD_BUDGET,
} from './bot-game.test-utils';

const BEGINNER_GAMES: readonly BotGameCase[] = [
  { label: 'classic, 2 seats', settings: { seatCount: 2 }, seed: 6 },
  { label: 'classic, 4 seats', settings: { seatCount: 4 }, seed: 6 },
  { label: 'classic, 6 seats with build windows', settings: { seatCount: 6 }, seed: 1 },
  { label: 'rush, 3 seats', settings: { mode: 'rush', seatCount: 3 }, seed: 2 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 1 },
  { label: 'cities, 4 seats', settings: { expansions: ['cities'], seatCount: 4 }, seed: 6 },
  {
    label: 'friendly blocker and balanced dice, 3 seats',
    settings: { friendlyBlocker: true, dice: 'balanced', seatCount: 3 },
    seed: 2,
  },
];

const CASUAL_GAMES: readonly BotGameCase[] = [
  { label: 'classic, 3 seats', settings: { seatCount: 3 }, seed: 4 },
  { label: 'classic, 5 seats with build windows', settings: { seatCount: 5 }, seed: 1 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 1 },
  { label: 'rush, 6 seats', settings: { mode: 'rush', seatCount: 6 }, seed: 2 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 2 },
  { label: 'cities, 4 seats', settings: { expansions: ['cities'], seatCount: 4 }, seed: 5 },
  {
    label: 'friendly blocker and balanced dice, 4 seats',
    settings: { friendlyBlocker: true, dice: 'balanced', seatCount: 4 },
    seed: 3,
  },
];

const SOLID_GAMES: readonly BotGameCase[] = [
  { label: 'classic, 3 seats', settings: { seatCount: 3 }, seed: 4 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 6 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 2 },
  { label: 'cities, 2 seats', settings: { expansions: ['cities'], seatCount: 2 }, seed: 3 },
];

const EXPERT_GAMES: readonly BotGameCase[] = [
  { label: 'classic, 2 seats', settings: { seatCount: 2 }, seed: 3 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 4 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 5 },
  { label: 'cities, 2 seats', settings: { expansions: ['cities'], seatCount: 2 }, seed: 1 },
];

// @FollowsBlueprint test-pure-unit
describe.each([
  { level: 'beginner' as const, games: BEGINNER_GAMES },
  { level: 'casual' as const, games: CASUAL_GAMES },
  { level: 'solid' as const, games: SOLID_GAMES },
  { level: 'expert' as const, games: EXPERT_GAMES },
])('a whole game of $level bots', ({ level, games }) => {
  it.each(games)('finishes $label with no refused record', ({ settings, seed }) => {
    const game = playBotGame({
      settings: makeBotSettings({ ...settings, mapSeed: `s${seed}` }),
      profiles: listStyledBots(level),
      seed,
      recordBudget: RECORD_BUDGET,
    });
    expect(game.final.phase).toBe('finished');
    expect(game.final.winner).not.toBeNull();
    expect(game.records.length).toBeLessThan(RECORD_BUDGET);
  });
});
