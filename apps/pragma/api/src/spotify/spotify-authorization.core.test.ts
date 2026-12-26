import { describe, expect, it } from 'vitest';
import {
  buildAuthorizeAddress,
  buildBandAddress,
  selectReturnDecision,
} from './spotify-authorization.core';

// @FollowsBlueprint test-pure-unit
describe('buildAuthorizeAddress', () => {
  it('asks for a code, for public playlists alone, and always lets the member pick the account', () => {
    const address = new URL(
      buildAuthorizeAddress({
        accountsOrigin: 'https://accounts.spotify.com',
        clientId: 'client-1',
        redirectUri: 'https://pragma-music.fr/api/spotify/callback',
        state: 'claims.signature',
      }),
    );
    expect(`${address.origin}${address.pathname}`).toBe('https://accounts.spotify.com/authorize');
    expect(Object.fromEntries(address.searchParams)).toStrictEqual({
      response_type: 'code',
      client_id: 'client-1',
      scope: 'playlist-modify-public',
      redirect_uri: 'https://pragma-music.fr/api/spotify/callback',
      state: 'claims.signature',
      show_dialog: 'true',
    });
  });

  it('keeps the path of the origin, which is where the fake Spotify is served', () => {
    const address = buildAuthorizeAddress({
      accountsOrigin: 'http://localhost:3008/api/__test/spotify',
      clientId: 'client-1',
      redirectUri: 'http://localhost:3008/api/spotify/callback',
      state: 'claims.signature',
    });
    expect(new URL(address).pathname).toBe('/api/__test/spotify/authorize');
  });
});

describe('buildBandAddress', () => {
  it('returns to the Band tab with the outcome', () => {
    expect(buildBandAddress('https://pragma-music.fr', 'declined')).toBe(
      'https://pragma-music.fr/band?spotify=declined',
    );
  });
});

describe('selectReturnDecision', () => {
  it('tells an approval, a member who declined and any other error apart', () => {
    expect(selectReturnDecision({ code: 'code-1', state: 's' })).toStrictEqual({
      kind: 'approved',
      code: 'code-1',
    });
    expect(selectReturnDecision({ error: 'access_denied', state: 's' })).toStrictEqual({
      kind: 'declined',
    });
    expect(selectReturnDecision({ error: 'server_error', state: 's' })).toStrictEqual({
      kind: 'failed',
    });
  });
});
