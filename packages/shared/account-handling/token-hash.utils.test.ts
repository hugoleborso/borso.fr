/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { hashTokenHex } from './token-hash.utils';

// @FollowsBlueprint test-pure-unit
describe('hashTokenHex', () => {
  it('answers the sha256 of a token as lowercase hex, as the copied grants store it', () => {
    expect(hashTokenHex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('answers two different digests for two different tokens', () => {
    expect(hashTokenHex('first')).not.toBe(hashTokenHex('second'));
  });
});
