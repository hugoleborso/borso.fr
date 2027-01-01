import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { describe, expect, it } from 'vitest';
import { nameWriteNobodyKeeps } from './unkept-write.core';

const { idempotencyKey, ballotToken, registrationToken } = PRAGMA_REQUEST_HEADERS;

// @FollowsBlueprint test-pure-unit
describe('nameWriteNobodyKeeps', () => {
  it.each(['/api/songs/1', new URL('https://pragma.test/api/songs/1?a=b')])(
    'names a write of the band that carries no key: %s',
    (input) => {
      expect(nameWriteNobodyKeeps(input, { method: 'PUT' })).toBe('PUT /api/songs/1');
    },
  );

  it('reads the address of a request', () => {
    const request = new Request('https://pragma.test/api/songs/1');
    expect(nameWriteNobodyKeeps(request, { method: 'PUT' })).toBe('PUT /api/songs/1');
  });

  it.each([idempotencyKey, ballotToken, registrationToken])(
    'lets a write leave that carries %s',
    (name) => {
      const init = { method: 'PUT', headers: { [name]: 'value' } };
      expect(nameWriteNobodyKeeps('/api/songs/1', init)).toBeNull();
    },
  );

  it('lets a read leave, and a write the phone does not keep', () => {
    expect(nameWriteNobodyKeeps('/api/songs/1', undefined)).toBeNull();
    expect(nameWriteNobodyKeeps('/api/me/password', { method: 'PUT' })).toBeNull();
  });
});
