import { describe, expect, it } from 'vitest';
import { type GameCase, playWholeGame, RECORD_BUDGET } from './bot-game.test-utils';

const BEGINNER_GAMES: readonly GameCase[] = [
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

// @FollowsBlueprint test-pure-unit
describe('a whole game of beginner bots', () => {
  it.each(BEGINNER_GAMES)('finishes $label with no refused record', (gameCase) => {
    const game = playWholeGame('beginner', gameCase);
    expect(game.final.phase).toBe('finished');
    expect(game.final.winner).not.toBeNull();
    expect(game.records.length).toBeLessThan(RECORD_BUDGET);
  });
});
