import { describe, expect, it } from 'vitest';
import { type GameCase, playWholeGame, RECORD_BUDGET } from './bot-game.test-utils';

const SOLID_GAMES: readonly GameCase[] = [
  { label: 'classic, 3 seats', settings: { seatCount: 3 }, seed: 4 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 6 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 2 },
  { label: 'cities, 2 seats', settings: { expansions: ['cities'], seatCount: 2 }, seed: 3 },
];

const EXPERT_GAMES: readonly GameCase[] = [
  { label: 'classic, 2 seats', settings: { seatCount: 2 }, seed: 3 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 4 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 5 },
  { label: 'cities, 2 seats', settings: { expansions: ['cities'], seatCount: 2 }, seed: 1 },
];

// @FollowsBlueprint test-pure-unit
describe('a whole game of solid bots', () => {
  it.each(SOLID_GAMES)('finishes $label with no refused record', (gameCase) => {
    const game = playWholeGame('solid', gameCase);
    expect(game.final.phase).toBe('finished');
    expect(game.final.winner).not.toBeNull();
    expect(game.records.length).toBeLessThan(RECORD_BUDGET);
  });
});

describe('a whole game of expert bots', () => {
  it.each(EXPERT_GAMES)('finishes $label with no refused record', (gameCase) => {
    const game = playWholeGame('expert', gameCase);
    expect(game.final.phase).toBe('finished');
    expect(game.final.winner).not.toBeNull();
    expect(game.records.length).toBeLessThan(RECORD_BUDGET);
  });
});
