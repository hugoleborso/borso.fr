import { ApiError } from '../../lib/api.client';
import { describe, expect, it } from 'vitest';
import {
  readAuthorizationQuery,
  readSignedOAuthQuery,
  SAID_WHEN_REQUEST_INVALID,
  selectConsentView,
} from './consent.core';

// @FollowsBlueprint test-pure-unit
describe('readAuthorizationQuery', () => {
  it('keeps every authorization parameter the address carries', () => {
    const search =
      '?response_type=code&client_id=client-1&redirect_uri=http%3A%2F%2F127.0.0.1%3A4000%2Fcallback' +
      '&code_challenge=abc&code_challenge_method=S256&state=s1&scope=pragma' +
      '&resource=https%3A%2F%2Fpragma.borso.fr%2Fmcp';
    expect(readAuthorizationQuery(search)).toEqual({
      response_type: 'code',
      client_id: 'client-1',
      redirect_uri: 'http://127.0.0.1:4000/callback',
      code_challenge: 'abc',
      code_challenge_method: 'S256',
      state: 's1',
      scope: 'pragma',
      resource: 'https://pragma.borso.fr/mcp',
    });
  });

  it('leaves out absent parameters and ignores ones the server does not read', () => {
    expect(readAuthorizationQuery('?client_id=client-1&prompt=consent')).toEqual({
      client_id: 'client-1',
    });
    expect(readAuthorizationQuery('')).toEqual({});
  });
});

describe('readSignedOAuthQuery', () => {
  it('hands the whole signed query on untouched, only without its question mark', () => {
    expect(readSignedOAuthQuery('?client_id=client-1&scope=pragma+offline_access&sig=a%2Bb')).toBe(
      'client_id=client-1&scope=pragma+offline_access&sig=a%2Bb',
    );
    expect(readSignedOAuthQuery('client_id=client-1')).toBe('client_id=client-1');
    expect(readSignedOAuthQuery('')).toBe('');
  });
});

describe('selectConsentView', () => {
  const FIRST_TRY = { data: undefined, isLoading: true, errorUpdateCount: 0, error: null };
  const REFUSED = new ApiError(400, 'consent 400', { error: 'invalid_request' });
  const BROKEN = new ApiError(500, 'consent 500', null);

  it('waits for the request, then shows the question', () => {
    expect(selectConsentView(FIRST_TRY)).toBe('loading');
    expect(selectConsentView({ ...FIRST_TRY, data: {}, isLoading: false })).toBe('read');
  });

  it('says itself that a refused request is not valid', () => {
    const refused = { ...FIRST_TRY, isLoading: false, errorUpdateCount: 1, error: REFUSED };
    expect(selectConsentView(refused)).toBe('invalid');
    expect(SAID_WHEN_REQUEST_INVALID.isSaidByScreen(REFUSED)).toBe(true);
  });

  it('never calls a request invalid because the server broke or the network was cut', () => {
    for (const error of [BROKEN, new TypeError('Failed to fetch')]) {
      const unread = { ...FIRST_TRY, isLoading: false, errorUpdateCount: 1, error };
      expect(selectConsentView(unread)).toBe('unread');
      expect(SAID_WHEN_REQUEST_INVALID.isSaidByScreen(error)).toBe(false);
    }
  });
});
