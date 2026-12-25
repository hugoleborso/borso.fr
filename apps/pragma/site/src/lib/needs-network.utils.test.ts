import { describe, expect, it } from 'vitest';
import { ApiError } from './api.client';
import { isCutByNetwork, selectUnkeptFailureKey } from './needs-network.utils';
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
