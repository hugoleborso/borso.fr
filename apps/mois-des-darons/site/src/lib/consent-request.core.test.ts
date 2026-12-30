import { describe, expect, it } from 'vitest';
import { ApiError } from '@borso/shared/http/api-failure';
import {
  isInvalidRequest,
  readConsentRequest,
  refuseExpiredRequest,
  selectReturnHost,
  selectSignedQuery,
  shouldAskAgain,
} from './consent-request.core';

const EXPIRED = new ApiError(400, 'authorization-request-invalid');

// @FollowsBlueprint test-pure-unit
describe('the request of an assistant', () => {
  it('names the assistant and the second it expires at', () => {
    const request = readConsentRequest('?client_id=c1&exp=1800&sig=s1');
    expect(request).toEqual({ clientId: 'c1', expiresAt: 1_800_000 });
    expect(() => {
      refuseExpiredRequest(request, new Date(1_799_999));
    }).not.toThrow();
    expect(() => {
      refuseExpiredRequest(request, new Date(1_800_000));
    }).toThrow(EXPIRED);
  });

  it('is expired when it names neither', () => {
    const request = readConsentRequest('');
    expect(request).toEqual({ clientId: '', expiresAt: 0 });
    expect(() => {
      refuseExpiredRequest(request, new Date());
    }).toThrow(EXPIRED);
  });

  it('is sent back as it was signed, without its question mark', () => {
    expect(selectSignedQuery('?client_id=c%201&sig=a%2Bb?')).toBe('client_id=c%201&sig=a%2Bb?');
  });
});

describe('isInvalidRequest', () => {
  it('tells a request that is no longer good from any other failure', () => {
    expect(isInvalidRequest(EXPIRED)).toBe(true);
    expect(isInvalidRequest(new ApiError(500, 'unexpected-failure'))).toBe(false);
    expect(isInvalidRequest(new TypeError('Failed to fetch'))).toBe(false);
    expect(isInvalidRequest(null)).toBe(false);
  });
});

describe('shouldAskAgain', () => {
  it('tries a failed read once more, and never a request that expired', () => {
    const offline = new TypeError('Failed to fetch');
    expect(shouldAskAgain(0, offline)).toBe(true);
    expect(shouldAskAgain(1, offline)).toBe(false);
    expect(shouldAskAgain(0, EXPIRED)).toBe(false);
  });
});

describe('selectReturnHost', () => {
  it('names the site that receives the answer', () => {
    expect(selectReturnHost('?redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fcallback')).toBe(
      'claude.ai',
    );
  });

  it.each(['', '?redirect_uri=nowhere'])('names none for %j', (search) => {
    expect(selectReturnHost(search)).toBeNull();
  });
});
