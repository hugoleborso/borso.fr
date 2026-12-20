import { describe, expect, it } from 'vitest';
import { COPIED_ID_PREFIX, isCopiedAccount, isCopiedPasskey } from './copied-credential.utils';

// @FollowsBlueprint test-pure-unit
describe('isCopiedPasskey', () => {
  it('reads a passkey with no aaguid as one copied at the switch', () => {
    expect(isCopiedPasskey({ aaguid: null })).toBe(true);
    expect(isCopiedPasskey({ aaguid: undefined })).toBe(true);
  });

  it('reads a passkey carrying an aaguid as one registered through Better Auth', () => {
    expect(isCopiedPasskey({ aaguid: '00000000-0000-0000-0000-000000000000' })).toBe(false);
    expect(isCopiedPasskey({ aaguid: '' })).toBe(false);
  });
});

describe('isCopiedAccount', () => {
  it('reads an account whose id starts with the copied prefix as copied', () => {
    expect(COPIED_ID_PREFIX).toBe('copied:');
    expect(isCopiedAccount({ id: 'copied:password:42' })).toBe(true);
  });

  it('reads any other account id as new, even one holding the prefix later on', () => {
    expect(isCopiedAccount({ id: '5d1c2b9e-copied:' })).toBe(false);
    expect(isCopiedAccount({ id: 'copied' })).toBe(false);
  });
});
