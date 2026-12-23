import { describe, expect, it } from 'vitest';
import { composeTypedPoints, isAskingForVote, readVotePoints } from './vote-panel.core';

// @FollowsBlueprint test-pure-unit
describe('readVotePoints', () => {
  it('takes whole points from 1 to 100', () => {
    expect(['0', '1', '100', '101', ''].map(readVotePoints)).toEqual([null, 1, 100, null, null]);
  });
});

describe('composeTypedPoints', () => {
  it('starts from the points already voted, or from an empty field', () => {
    expect(composeTypedPoints({ kind: 'points', points: 30 })).toBe('30');
    expect(composeTypedPoints({ kind: 'refusal' })).toBe('');
    expect(composeTypedPoints(null)).toBe('');
  });
});

describe('isAskingForVote', () => {
  const ownVote = { kind: 'points', points: 30 } as const;

  it('asks once, then again only on demand', () => {
    expect(isAskingForVote({ ownVote: null, canVote: true, isChanging: false })).toBe(true);
    expect(isAskingForVote({ ownVote, canVote: true, isChanging: false })).toBe(false);
    expect(isAskingForVote({ ownVote, canVote: true, isChanging: true })).toBe(true);
  });

  it('never asks who cannot vote', () => {
    expect(isAskingForVote({ ownVote: null, canVote: false, isChanging: false })).toBe(false);
    expect(isAskingForVote({ ownVote, canVote: false, isChanging: true })).toBe(false);
  });
});
