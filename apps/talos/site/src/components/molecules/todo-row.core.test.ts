import { describe, expect, it } from 'vitest';
import { describeTodoRowText } from './todo-row.core';

const LONGEST_UNCUT = 'a'.repeat(110);
const CUT = 'a'.repeat(111);

// @FollowsBlueprint test-pure-unit
describe('describeTodoRowText', () => {
  it('cuts a text past 110 letters, and leaves its whole to the page of the todo', () => {
    expect(describeTodoRowText(LONGEST_UNCUT, [])).toEqual({ isTextCut: false, readerLines: null });
    expect(describeTodoRowText(CUT, [])).toEqual({ isTextCut: true, readerLines: null });
  });

  it('opens the text and every note in a reader once one note is past 110 letters', () => {
    const short = { text: 'Revue Atlas' };
    expect(describeTodoRowText('CV', [short, { text: LONGEST_UNCUT }]).readerLines).toBeNull();
    expect(describeTodoRowText('CV', [short, { text: CUT }]).readerLines).toEqual([
      'CV',
      'Revue Atlas',
      CUT,
    ]);
  });
});
