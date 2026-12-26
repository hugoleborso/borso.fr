import { asSearchableIsrc } from '@domain/isrc.core';
import { describe, expect, it } from 'vitest';
import {
  answerFakeProfile,
  answerFakeSearch,
  answerFakeToken,
  buildFakeConnection,
  buildFakeSpotifyEnvironment,
  createFakePlaylist,
  editFakePlaylist,
  type FakePlaylist,
  buildApprovalPage,
  ISRC_THE_FAKE_LACKS,
  selectApprovalChoices,
} from './fake-spotify.core';

const HUGO = 'Bearer fake-access-fake-account-hugo';
const LEA = 'Bearer fake-access-fake-account-lea';
const STRANGER = 'Bearer someone-else';
const APPLICATION = 'Bearer fake-access-application';
const REDIRECT_URI = 'http://localhost:3008/api/spotify/callback';
const NOT_SIGNED_IN = {
  status: 401,
  body: { error: { status: 401, message: 'Invalid access token' } },
};
const PLAYLIST: FakePlaylist = {
  id: 'playlist-1',
  accountId: 'fake-account-hugo',
  name: 'Concert',
  isPublic: true,
  trackUris: ['spotify:track:first'],
};

// @FollowsBlueprint test-pure-unit
describe('buildFakeSpotifyEnvironment', () => {
  it('points every Spotify address at the local server', () => {
    expect(buildFakeSpotifyEnvironment('http://localhost:3008')).toStrictEqual({
      SPOTIFY_CREDENTIALS: 'fake-spotify-client:fake-spotify-secret',
      SPOTIFY_ACCOUNTS_ORIGIN: 'http://localhost:3008/api/__test/spotify',
      SPOTIFY_API_ORIGIN: 'http://localhost:3008/api/__test/spotify',
      SPOTIFY_REDIRECT_URI: REDIRECT_URI,
    });
  });
});

describe('selectApprovalChoices', () => {
  const request = { redirectUri: REDIRECT_URI, state: 'a&b' };

  it('offers two accounts and a refusal, each returning the state', () => {
    expect(selectApprovalChoices(request, REDIRECT_URI)).toStrictEqual([
      {
        label: 'Approve as Hugo B.',
        address: `${REDIRECT_URI}?code=fake-code-fake-account-hugo&state=a%26b`,
      },
      {
        label: 'Approve as Léa M.',
        address: `${REDIRECT_URI}?code=fake-code-fake-account-lea&state=a%26b`,
      },
      { label: 'Decline', address: `${REDIRECT_URI}?error=access_denied&state=a%26b` },
    ]);
  });

  it('refuses an address that is not the registered one, and every address when none is', () => {
    expect(selectApprovalChoices(request, 'https://pragma-music.fr/callback')).toBeNull();
    expect(selectApprovalChoices(request, null)).toBeNull();
  });
});

describe('buildApprovalPage', () => {
  it('links each choice, with its address and label escaped', async () => {
    const page = await buildApprovalPage([
      { label: '<b>Hugo', address: 'http://localhost/?a="&b' },
    ]);
    expect(page.toString()).toContain(
      '<p><a href="http://localhost/?a=&quot;&amp;b">&lt;b&gt;Hugo</a></p>',
    );
    expect(page.toString()).toMatch(/^<!doctype html>/);
  });
});

describe('answerFakeToken', () => {
  it('trades a code for an access token and a refresh token of the approved account', () => {
    expect(
      answerFakeToken({ grant_type: 'authorization_code', code: 'fake-code-fake-account-lea' }),
    ).toStrictEqual({
      status: 200,
      body: {
        access_token: 'fake-access-fake-account-lea',
        expires_in: 3_600,
        refresh_token: 'fake-refresh-fake-account-lea',
      },
    });
  });

  it('refreshes without a new refresh token', () => {
    expect(
      answerFakeToken({
        grant_type: 'refresh_token',
        refresh_token: 'fake-refresh-fake-account-hugo',
      }),
    ).toStrictEqual({
      status: 200,
      body: { access_token: 'fake-access-fake-account-hugo', expires_in: 3_600 },
    });
  });

  it('gives the application a token of its own', () => {
    expect(answerFakeToken({ grant_type: 'client_credentials' })).toStrictEqual({
      status: 200,
      body: { access_token: 'fake-access-application', expires_in: 3_600 },
    });
  });

  it('refuses a code or a refresh token it never gave', () => {
    const invalidGrant = { status: 400, body: { error: 'invalid_grant' } };
    expect(
      answerFakeToken({ grant_type: 'authorization_code', code: 'fake-refresh-fake-account-hugo' }),
    ).toStrictEqual(invalidGrant);
    expect(
      answerFakeToken({
        grant_type: 'refresh_token',
        refresh_token: 'fake-code-fake-account-hugo',
      }),
    ).toStrictEqual(invalidGrant);
  });
});

describe('answerFakeProfile', () => {
  it('names the account of the token, and refuses any other token', () => {
    expect(answerFakeProfile(HUGO)).toStrictEqual({
      status: 200,
      body: { account_id: 'fake-account-hugo', display_name: 'Hugo B.' },
    });
    expect(answerFakeProfile(APPLICATION)).toStrictEqual(NOT_SIGNED_IN);
  });
});

describe('answerFakeSearch', () => {
  it('finds a track of a real id length for any ISRC but one', () => {
    expect(answerFakeSearch(APPLICATION, 'isrc:ZZPRG2600001')).toStrictEqual({
      status: 200,
      body: { tracks: { items: [{ id: 'ZZPRG26000010000000000' }] } },
    });
    expect(answerFakeSearch(APPLICATION, `isrc:${ISRC_THE_FAKE_LACKS}`)).toStrictEqual({
      status: 200,
      body: { tracks: { items: [] } },
    });
    expect(asSearchableIsrc(ISRC_THE_FAKE_LACKS)).toBe(ISRC_THE_FAKE_LACKS);
  });

  it('refuses a call without the application token', () => {
    expect(answerFakeSearch(STRANGER, 'isrc:ZZPRG2600001')).toStrictEqual(NOT_SIGNED_IN);
  });
});

describe('createFakePlaylist', () => {
  const requested = { id: 'playlist-1', name: 'Concert', isPublic: true };

  it('creates an empty playlist owned by the account of the token', () => {
    expect(createFakePlaylist(LEA, requested)).toStrictEqual({
      answer: { status: 201, body: { id: 'playlist-1' } },
      playlist: { ...requested, accountId: 'fake-account-lea', trackUris: [] },
    });
  });

  it('creates nothing without an account', () => {
    expect(createFakePlaylist(APPLICATION, requested)).toStrictEqual({
      answer: NOT_SIGNED_IN,
      playlist: null,
    });
  });
});

describe('editFakePlaylist', () => {
  const snapshot = { snapshot_id: 'fake-snapshot' };

  it('renames with an empty body and leaves the tracks', () => {
    expect(editFakePlaylist(HUGO, PLAYLIST, { kind: 'rename', name: 'Tour' })).toStrictEqual({
      answer: { status: 200, body: null },
      playlist: { ...PLAYLIST, name: 'Tour' },
    });
  });

  it('replaces the tracks, or adds after them', () => {
    expect(editFakePlaylist(HUGO, PLAYLIST, { kind: 'replace', uris: ['b'] })).toStrictEqual({
      answer: { status: 200, body: snapshot },
      playlist: { ...PLAYLIST, trackUris: ['b'] },
    });
    expect(editFakePlaylist(HUGO, PLAYLIST, { kind: 'add', uris: ['b'] })).toStrictEqual({
      answer: { status: 201, body: snapshot },
      playlist: { ...PLAYLIST, trackUris: ['spotify:track:first', 'b'] },
    });
  });

  it('refuses a stranger, an unknown playlist and the playlist of another account', () => {
    const edit = { kind: 'rename', name: 'Tour' } as const;
    expect(editFakePlaylist(STRANGER, PLAYLIST, edit)).toStrictEqual({
      answer: NOT_SIGNED_IN,
      playlist: null,
    });
    expect(editFakePlaylist(HUGO, null, edit)).toStrictEqual({
      answer: { status: 404, body: { error: { status: 404, message: 'Not found' } } },
      playlist: null,
    });
    expect(editFakePlaylist(LEA, PLAYLIST, edit)).toStrictEqual({
      answer: { status: 403, body: { error: { status: 403, message: 'Not the owner' } } },
      playlist: null,
    });
  });
});

describe('buildFakeConnection', () => {
  const now = new Date('2026-12-26T10:00:00.000Z');
  const connected = {
    accountId: 'fake-account-hugo',
    accountName: 'Hugo B.',
    refreshToken: 'fake-refresh-fake-account-hugo',
    authorizedAt: now,
    refusedAt: null,
  };

  it('holds a row for a connected and an expired account, and none otherwise', () => {
    expect(buildFakeConnection('none', now)).toBeNull();
    expect(buildFakeConnection('connected', now)).toStrictEqual(connected);
    expect(buildFakeConnection('expired', now)).toStrictEqual({ ...connected, refusedAt: now });
  });
});
