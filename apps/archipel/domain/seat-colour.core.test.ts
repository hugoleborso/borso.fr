import { describe, expect, it } from 'vitest';
import { PLAYER_COLOURS } from './game-settings.types';
import { chooseSeatColour, predictSeatColours } from './seat-colour.core';

// @FollowsBlueprint test-pure-unit
describe('chooseSeatColour', () => {
  it('gives a seat its own colour while nobody wears it, whatever order the seats fill in', () => {
    expect(chooseSeatColour(['red', 'blue'], 3)).toBe('white');
    expect(chooseSeatColour(['red', 'blue', 'white'], 2)).toBe('orange');
  });

  it('gives a player the colour of their profile first, while nobody wears it', () => {
    expect(chooseSeatColour(['red', 'blue'], 2, 'green')).toBe('green');
    expect(chooseSeatColour(['red', 'blue'], 2, 'red')).toBe('orange');
    expect(chooseSeatColour(['red', 'blue'], 2, null)).toBe('orange');
  });

  it("falls back to the first free colour once the seat's own colour is worn", () => {
    expect(chooseSeatColour(['red', 'blue', 'white'], 3)).toBe('orange');
    expect(chooseSeatColour(['red'], PLAYER_COLOURS.length + 1)).toBe('blue');
  });

  it('finds no colour once all six are worn', () => {
    expect(chooseSeatColour([...PLAYER_COLOURS], 2)).toBeNull();
  });
});

describe('predictSeatColours', () => {
  it('gives robots on the second and fourth seats the colours the seats step shows', () => {
    const colours = predictSeatColours(4, [{ seat: 0, colour: 'red' }]);
    expect([...colours.entries()].toSorted(([a], [b]) => a - b)).toStrictEqual([
      [0, 'red'],
      [1, 'blue'],
      [2, 'orange'],
      [3, 'white'],
    ]);
  });

  it('keeps the colour a seated player wears, and moves a seat whose colour they took', () => {
    const colours = predictSeatColours(4, [
      { seat: 0, colour: 'blue' },
      { seat: 2, colour: 'purple' },
    ]);
    expect(colours.get(0)).toBe('blue');
    expect(colours.get(1)).toBe('red');
    expect(colours.get(2)).toBe('purple');
    expect(colours.get(3)).toBe('white');
  });

  it('leaves a seat uncoloured when every colour is already worn', () => {
    const everyColour = PLAYER_COLOURS.map((colour, seat) => ({ seat, colour }));
    const colours = predictSeatColours(PLAYER_COLOURS.length + 1, everyColour);
    expect(colours.has(PLAYER_COLOURS.length)).toBe(false);
    expect(colours.size).toBe(PLAYER_COLOURS.length);
  });
});
