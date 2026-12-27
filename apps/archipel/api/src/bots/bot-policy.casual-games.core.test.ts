import { describe, expect, it } from 'vitest';
import { type GameCase, playWholeGame, RECORD_BUDGET } from './bot-game.test-utils';

const CASUAL_GAMES: readonly GameCase[] = [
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

// @FollowsBlueprint test-pure-unit
describe('a whole game of casual bots', () => {
  it.each(CASUAL_GAMES)('finishes $label with no refused record', (gameCase) => {
    const game = playWholeGame('casual', gameCase);
    expect(game.final.phase).toBe('finished');
    expect(game.final.winner).not.toBeNull();
    expect(game.records.length).toBeLessThan(RECORD_BUDGET);
  });
});
