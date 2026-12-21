import { PLAYER_COLOURS } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import {
  PAINT_NAMES,
  paintPlayerColour,
  readPaintName,
  selectSeatColour,
} from './player-colours.utils';

// @FollowsBlueprint test-pure-unit
describe('paintPlayerColour', () => {
  it('gives each player colour its own paint', () => {
    const names = PLAYER_COLOURS.map(readPaintName);
    expect(new Set(names).size).toBe(PLAYER_COLOURS.length);
    expect(names.toSorted()).toEqual([...PAINT_NAMES].toSorted());
  });

  it('paints green as pink and purple as black, as the validated table does', () => {
    expect([readPaintName('green'), readPaintName('purple')]).toEqual(['pink', 'black']);
  });

  it('reads every paint from the design tokens', () => {
    expect(paintPlayerColour('red')).toEqual({
      fill: 'var(--color-player-red)',
      edge: 'var(--color-player-red-edge)',
      body: 'var(--color-player-red)',
      ink: 'var(--color-on-dark)',
    });
    expect(paintPlayerColour('purple').body).toBe('var(--color-player-black-body)');
    expect(paintPlayerColour('white').ink).toBe('var(--color-ink)');
  });
});

describe('selectSeatColour', () => {
  it('takes the colour the table chose for a seat', () => {
    expect(selectSeatColour(['blue', 'orange'], 1)).toBe('orange');
  });

  it('falls back on the colour order when the table chose none', () => {
    expect(selectSeatColour([], 2)).toBe(PLAYER_COLOURS[2]);
    expect(selectSeatColour([], 7)).toBe(PLAYER_COLOURS[1]);
    expect(selectSeatColour([], -1)).toBe('red');
  });
});
