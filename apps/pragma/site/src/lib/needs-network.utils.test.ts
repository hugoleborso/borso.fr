import { describe, expect, it } from 'vitest';
import { ApiError } from './api.client';
import {
  isCutByNetwork,
  isCutWithNoAnswerSince,
  isErrorOfTheCut,
  selectUnkeptFailureKey,
} from './needs-network.utils';
import { NetworkDropError } from './read-batch.core';

const CUT = new NetworkDropError(new TypeError('Failed to fetch'));

// @FollowsBlueprint test-pure-unit
describe('selectUnkeptFailureKey', () => {
  it('says that the network is needed when the request never got an answer', () => {
    expect(isCutByNetwork(CUT)).toBe(true);
    expect(selectUnkeptFailureKey(CUT, 'auth.invalidPassword')).toBe('common.needsNetwork');
  });

  it.each([
    ['a refusal of the server', new ApiError(401, 'password 401', null)],
    ['a permission the member closed', new DOMException('closed', 'NotAllowedError')],
  ])('keeps the own message of %s', (_case, error) => {
    expect(isCutByNetwork(error)).toBe(false);
    expect(selectUnkeptFailureKey(error, 'auth.invalidPassword')).toBe('auth.invalidPassword');
  });
});

// @FollowsBlueprint test-pure-unit
describe('isErrorOfTheCut', () => {
  it('leaves to the offline banner what failed offline, or by a cut', () => {
    const refusal = new ApiError(500, 'songs 500', null);
    expect(isErrorOfTheCut(refusal, true)).toBe(false);
    expect(isErrorOfTheCut(refusal, false)).toBe(true);
    expect(isErrorOfTheCut(CUT, true)).toBe(true);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isCutWithNoAnswerSince', () => {
  it('holds for a cut while the server answered nothing else', () => {
    const refusal = new ApiError(500, 'songs 500', null);
    expect(isCutWithNoAnswerSince(CUT, { atDeparture: 2, now: 2 })).toBe(true);
    expect(isCutWithNoAnswerSince(CUT, { atDeparture: 2, now: 3 })).toBe(false);
    expect(isCutWithNoAnswerSince(refusal, { atDeparture: 2, now: 2 })).toBe(false);
  });
});
