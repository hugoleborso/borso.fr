import { describe, expect, it } from 'vitest';
import { ApiError } from '../api.client';
import { isAlreadyDrawn, selectDrawErrorKey } from './draw-refusal.core';

const ALREADY_DRAWN = new ApiError(409, 'draw 409', null);
const BROKEN = new ApiError(500, 'draw 500', null);

// @FollowsBlueprint test-pure-unit
describe('the refusal of a draw', () => {
  it('tells a draw another member already made from any other failure', () => {
    expect(isAlreadyDrawn(ALREADY_DRAWN)).toBe(true);
    expect(isAlreadyDrawn(BROKEN)).toBe(false);
    expect(isAlreadyDrawn({ status: 409 })).toBe(false);
  });

  it('names the message of each, and none when the draw did not fail', () => {
    expect(selectDrawErrorKey(null)).toBeNull();
    expect(selectDrawErrorKey(ALREADY_DRAWN)).toBe('sessions.drawAlreadyMade');
    expect(selectDrawErrorKey(BROKEN)).toBe('sessions.drawFailed');
    expect(selectDrawErrorKey(new Error('offline'))).toBe('sessions.drawFailed');
  });
});
