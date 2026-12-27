import { describe, expect, it } from 'vitest';
import { findStoredComment, findTransitionNote } from './transitions.utils';

const FIRST = { songAId: 'a', songBId: 'b', comment: 'segue', updatedAt: '2026-01-01T00:00:00Z' };
const SECOND = { songAId: 'b', songBId: 'c', comment: 'stop', updatedAt: '2026-01-01T00:00:00Z' };

// @FollowsBlueprint test-pure-unit
describe('findTransitionNote', () => {
  it('gives the note of that pair, in that order', () => {
    expect(findTransitionNote([FIRST, SECOND], 'b', 'c')).toBe('stop');
  });

  it.each([
    ['c', 'b'],
    ['b', 'a'],
    [undefined, 'c'],
  ])('gives nothing from %s to %s', (playedId, nextId) => {
    expect(findTransitionNote([FIRST, SECOND], playedId, nextId)).toBe('');
  });
});

describe('findStoredComment', () => {
  it('tells a pair that has no note from a note left empty', () => {
    expect(findStoredComment([{ ...FIRST, comment: '' }], 'a', 'b')).toBe('');
    expect(findStoredComment([FIRST], 'b', 'c')).toBeNull();
  });
});
