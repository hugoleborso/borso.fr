import { describe, expect, it } from 'vitest';
import {
  readPlaylistCreation,
  readPlaylistEdit,
  readProfileAnswer,
  readTokenAnswer,
  selectHeldAccessToken,
} from './spotify-account.core';

const NOW = 1_700_000_000_000;
const GRANT = { access_token: 'access-1', expires_in: 3_600 };
const TOKEN = { accessToken: 'access-1', expiresAtMillis: NOW + 3_540_000 };
const REFUSED = { kind: 'refused' };

// @FollowsBlueprint test-pure-unit
describe('readTokenAnswer', () => {
  it('reads a rotated refresh token, and null when Spotify keeps the one used', () => {
    expect(
      readTokenAnswer({ status: 200, body: { ...GRANT, refresh_token: 'refresh-2' } }, NOW),
    ).toStrictEqual({ kind: 'ok', token: TOKEN, refreshToken: 'refresh-2' });
    for (const body of [GRANT, { ...GRANT, refresh_token: '' }]) {
      expect(readTokenAnswer({ status: 200, body }, NOW)).toStrictEqual({
        kind: 'ok',
        token: TOKEN,
        refreshToken: null,
      });
    }
  });

  it('tells a grant Spotify ended from every other refusal', () => {
    const ended = { error: 'invalid_grant', error_description: 'Refresh token revoked' };
    expect(readTokenAnswer({ status: 400, body: ended }, NOW)).toStrictEqual({
      kind: 'invalid-grant',
    });
    expect(readTokenAnswer({ status: 500, body: ended }, NOW)).toStrictEqual(REFUSED);
    expect(readTokenAnswer({ status: 400, body: { error: 'invalid_client' } }, NOW)).toStrictEqual(
      REFUSED,
    );
    expect(readTokenAnswer({ status: 503, body: GRANT }, NOW)).toStrictEqual(REFUSED);
    expect(readTokenAnswer({ status: 200, body: {} }, NOW)).toStrictEqual(REFUSED);
  });
});

describe('selectHeldAccessToken', () => {
  const held = { refreshToken: 'refresh-1', token: TOKEN };

  it('answers the token only for the refresh token that obtained it, until it expires', () => {
    expect(selectHeldAccessToken(held, 'refresh-1', NOW)).toBe('access-1');
    expect(selectHeldAccessToken(held, 'refresh-of-another-account', NOW)).toBeNull();
    expect(selectHeldAccessToken(held, 'refresh-1', TOKEN.expiresAtMillis)).toBeNull();
    expect(selectHeldAccessToken(null, 'refresh-1', NOW)).toBeNull();
  });
});

describe('readProfileAnswer', () => {
  it('names the account by its account id, else by its id', () => {
    expect(
      readProfileAnswer({
        status: 200,
        body: { account_id: 'account-1', id: 'user-1', display_name: 'Hugo B.' },
      }),
    ).toStrictEqual({ kind: 'ok', accountId: 'account-1', accountName: 'Hugo B.' });
    expect(readProfileAnswer({ status: 200, body: { id: 'user-1' } })).toStrictEqual({
      kind: 'ok',
      accountId: 'user-1',
      accountName: null,
    });
  });

  it('keeps an account whose name is null or empty, as one with no name', () => {
    for (const displayName of [null, '']) {
      expect(
        readProfileAnswer({ status: 200, body: { id: 'user-1', display_name: displayName } }),
      ).toStrictEqual({ kind: 'ok', accountId: 'user-1', accountName: null });
    }
  });

  it('refuses an answer that names no account', () => {
    const answers = [
      { status: 403, body: { id: 'user-1' } },
      { status: 200, body: { display_name: 'Hugo B.' } },
      { status: 200, body: { id: '' } },
      { status: 200, body: { id: 'user-1', account_id: '' } },
      { status: 200, body: null },
    ];
    for (const answer of answers) expect(readProfileAnswer(answer)).toStrictEqual(REFUSED);
  });
});

describe('readPlaylistCreation', () => {
  it('names the created playlist', () => {
    for (const status of [200, 201]) {
      expect(readPlaylistCreation({ status, body: { id: 'playlist-1' } })).toStrictEqual({
        kind: 'ok',
        playlistId: 'playlist-1',
      });
    }
  });

  it('refuses another status, and an answer that names no playlist', () => {
    expect(readPlaylistCreation({ status: 403, body: { id: 'playlist-1' } })).toStrictEqual(
      REFUSED,
    );
    for (const body of [null, {}, { id: '' }]) {
      expect(readPlaylistCreation({ status: 201, body })).toStrictEqual(REFUSED);
    }
  });
});

describe('readPlaylistEdit', () => {
  it.each([
    [200, 'ok'],
    [201, 'ok'],
    [404, 'gone'],
    [401, 'refused'],
    [429, 'refused'],
    [500, 'refused'],
  ])('reads %i as %s', (status, kind) => {
    expect(readPlaylistEdit(status)).toStrictEqual({ kind });
  });
});
