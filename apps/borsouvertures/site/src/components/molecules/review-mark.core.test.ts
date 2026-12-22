import { describe, expect, it } from 'vitest';
import { selectReviewMark } from './review-mark.core';

// @FollowsBlueprint test-pure-unit
describe('selectReviewMark', () => {
  it('draws no mark while the card still asks', () => {
    expect(selectReviewMark('opponent-moving', 'black', null)).toBeNull();
    expect(selectReviewMark('your-move', 'black', null)).toBeNull();
  });

  it('centres the check on the board once the card is recalled', () => {
    expect(selectReviewMark('recalled', 'black', null)).toEqual({
      tone: 'recalled',
      square: null,
    });
  });

  it('puts the cross on the wrong move while it stands on the board', () => {
    expect(selectReviewMark('missed', 'black', 'a7a6')).toEqual({
      tone: 'missed',
      square: 'a6',
    });
  });

  it('puts the cross in the top right corner otherwise, so it never crosses out the right move', () => {
    expect(selectReviewMark('missed', 'white', null)).toEqual({ tone: 'missed', square: 'h8' });
    expect(selectReviewMark('missed', 'black', null)).toEqual({ tone: 'missed', square: 'a1' });
  });
});
