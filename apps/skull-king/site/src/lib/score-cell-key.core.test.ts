import { describe, expect, it } from 'vitest';
import { scoreCellKey } from './score-cell-key.core';

describe('scoreCellKey', () => {
  it('names a cell by its round and its player, so one cell is found again after a render', () => {
    expect(scoreCellKey(3, 'player-1')).toBe('3:player-1');
  });
});
