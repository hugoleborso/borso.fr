import { describe, expect, it } from 'vitest';
import { readAuthorizationQuery, selectConsentView } from './consent-panel.core';

// @FollowsBlueprint test-pure-unit
describe('readAuthorizationQuery', () => {
  it('keeps the authorization parameters of the address and nothing else', () => {
    expect(
      readAuthorizationQuery(
        '?response_type=code&client_id=c-1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb&code_challenge=abc&code_challenge_method=S256&state=s&scope=talos&resource=https%3A%2F%2Ftalos.borso.fr%2Fmcp&utm=x',
      ),
    ).toEqual({
      response_type: 'code',
      client_id: 'c-1',
      redirect_uri: 'https://claude.ai/cb',
      code_challenge: 'abc',
      code_challenge_method: 'S256',
      state: 's',
      scope: 'talos',
      resource: 'https://talos.borso.fr/mcp',
    });
  });

  it('reads an address without parameters as an empty request', () => {
    expect(readAuthorizationQuery('')).toEqual({});
  });
});

describe('selectConsentView', () => {
  it.each([
    [{ isPending: true, isError: false, isApproved: false }, 'loading'],
    [{ isPending: false, isError: true, isApproved: false }, 'invalid'],
    [{ isPending: false, isError: false, isApproved: false }, 'ready'],
    [{ isPending: false, isError: false, isApproved: true }, 'leaving'],
    [{ isPending: true, isError: false, isApproved: true }, 'leaving'],
  ] as const)('shows %o as %s', (progress, view) => {
    expect(selectConsentView(progress)).toBe(view);
  });
});
