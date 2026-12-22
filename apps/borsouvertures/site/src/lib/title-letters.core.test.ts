import { describe, expect, it } from 'vitest';
import { listTitleWords } from './title-letters.core';

// @FollowsBlueprint test-pure-unit
describe('listTitleWords', () => {
  it('keeps the words apart and counts the letters across them', () => {
    expect(listTitleWords('Né !')).toEqual([
      {
        id: 'word-0',
        letters: [
          { id: 'letter-0', order: 0, letter: 'N' },
          { id: 'letter-1', order: 1, letter: 'é' },
        ],
      },
      { id: 'word-1', letters: [{ id: 'letter-2', order: 2, letter: '!' }] },
    ]);
  });
});
