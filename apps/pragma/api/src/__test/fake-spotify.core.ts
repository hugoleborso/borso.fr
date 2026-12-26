import { html } from 'hono/html';
import type { FakeConnectionStatus, FakeTokenForm } from './fake-spotify.schema';

export const FAKE_SPOTIFY_PATH = '/api/__test/spotify';
export const FAKE_CLIENT_ID = 'fake-spotify-client';
export const ISRC_THE_FAKE_LACKS = 'ZZPRG2600004';

const FAKE_CREDENTIALS = `${FAKE_CLIENT_ID}:fake-spotify-secret`;
const CALLBACK_PATH = '/api/spotify/callback';

/**
 * @FollowsBlueprint core-projection
 * @DependsOnExternal spotify
 */
export function buildFakeSpotifyEnvironment(apiOrigin: string) {
  const fakeOrigin = `${apiOrigin}${FAKE_SPOTIFY_PATH}`;
  return {
    SPOTIFY_CREDENTIALS: FAKE_CREDENTIALS,
    SPOTIFY_ACCOUNTS_ORIGIN: fakeOrigin,
    SPOTIFY_API_ORIGIN: fakeOrigin,
    SPOTIFY_REDIRECT_URI: `${apiOrigin}${CALLBACK_PATH}`,
  };
}

const FAKE_ACCOUNTS = [
  { accountId: 'fake-account-hugo', accountName: 'Hugo B.' },
  { accountId: 'fake-account-lea', accountName: 'Léa M.' },
] as const;
type FakeAccount = (typeof FAKE_ACCOUNTS)[number];

const CODE_PREFIX = 'fake-code-';
const REFRESH_TOKEN_PREFIX = 'fake-refresh-';
const ACCESS_TOKEN_PREFIX = 'Bearer fake-access-';
const APPLICATION_ACCOUNT_ID = 'application';

function findAccountNamedBy(credential: string, prefix: string): FakeAccount | null {
  return FAKE_ACCOUNTS.find((account) => credential === `${prefix}${account.accountId}`) ?? null;
}

export interface ApprovalRequest {
  readonly redirectUri: string;
  readonly state: string;
}

export interface ApprovalChoice {
  readonly label: string;
  readonly address: string;
}

function buildReturnAddress(request: ApprovalRequest, answer: Record<string, string>): string {
  const query = new URLSearchParams({ ...answer, state: request.state });
  return `${request.redirectUri}?${query.toString()}`;
}

// @FollowsBlueprint core-decision
export function selectApprovalChoices(
  request: ApprovalRequest,
  registeredRedirectUri: string | null,
): ApprovalChoice[] | null {
  if (request.redirectUri !== registeredRedirectUri) return null;
  return [
    ...FAKE_ACCOUNTS.map(({ accountId, accountName }) => ({
      label: `Approve as ${accountName}`,
      address: buildReturnAddress(request, { code: `${CODE_PREFIX}${accountId}` }),
    })),
    { label: 'Decline', address: buildReturnAddress(request, { error: 'access_denied' }) },
  ];
}

// @FollowsBlueprint core-projection
export function buildApprovalPage(choices: readonly ApprovalChoice[]) {
  return html`<!doctype html>
    <meta name="viewport" content="width=device-width" />
    <title>Fake Spotify</title>
    <h1>Fake Spotify</h1>
    ${choices.map(({ label, address }) => html`<p><a href="${address}">${label}</a></p>`)}`;
}

export interface FakeAnswer {
  readonly status: number;
  readonly body: Readonly<Record<string, unknown>> | null;
}

const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const TOKEN_LIFETIME_IN_SECONDS = 3_600;

function refuse(status: number, message: string): FakeAnswer {
  return { status, body: { error: { status, message } } };
}

const INVALID_TOKEN = refuse(HTTP_UNAUTHORIZED, 'Invalid access token');

function grantTo(holderId: string, refreshToken: Record<string, string> = {}): FakeAnswer {
  const access_token = `fake-access-${holderId}`;
  return {
    status: HTTP_OK,
    body: { access_token, expires_in: TOKEN_LIFETIME_IN_SECONDS, ...refreshToken },
  };
}

// @FollowsBlueprint core-decision
export function answerFakeToken(form: FakeTokenForm): FakeAnswer {
  if (form.grant_type === 'client_credentials') return grantTo(APPLICATION_ACCOUNT_ID);
  const isFirstGrant = form.grant_type === 'authorization_code';
  const account = isFirstGrant
    ? findAccountNamedBy(form.code, CODE_PREFIX)
    : findAccountNamedBy(form.refresh_token, REFRESH_TOKEN_PREFIX);
  if (account === null) return { status: HTTP_BAD_REQUEST, body: { error: 'invalid_grant' } };
  const { accountId } = account;
  return grantTo(
    accountId,
    isFirstGrant ? { refresh_token: `${REFRESH_TOKEN_PREFIX}${accountId}` } : {},
  );
}

// @FollowsBlueprint core-decision
export function answerFakeProfile(authorization: string): FakeAnswer {
  const account = findAccountNamedBy(authorization, ACCESS_TOKEN_PREFIX);
  if (account === null) return INVALID_TOKEN;
  const { accountId, accountName } = account;
  return { status: HTTP_OK, body: { account_id: accountId, display_name: accountName } };
}

const ISRC_QUERY_PREFIX = 'isrc:';
const TRACK_ID_LENGTH = 22;

// @FollowsBlueprint core-decision
export function answerFakeSearch(authorization: string, query: string): FakeAnswer {
  if (authorization !== `${ACCESS_TOKEN_PREFIX}${APPLICATION_ACCOUNT_ID}`) return INVALID_TOKEN;
  const isrc = query.slice(ISRC_QUERY_PREFIX.length);
  const foundTracks =
    isrc === ISRC_THE_FAKE_LACKS ? [] : [{ id: isrc.padEnd(TRACK_ID_LENGTH, '0') }];
  return { status: HTTP_OK, body: { tracks: { items: foundTracks } } };
}

export interface FakePlaylist {
  readonly id: string;
  readonly accountId: string;
  readonly name: string;
  readonly isPublic: boolean;
  readonly trackUris: readonly string[];
}

export type FakePlaylistEdit =
  | { readonly kind: 'rename'; readonly name: string }
  | { readonly kind: 'replace' | 'add'; readonly uris: readonly string[] };

export interface FakePlaylistOutcome {
  readonly answer: FakeAnswer;
  readonly playlist: FakePlaylist | null;
}

// @FollowsBlueprint core-decision
export function createFakePlaylist(
  authorization: string,
  requested: Pick<FakePlaylist, 'id' | 'name' | 'isPublic'>,
): FakePlaylistOutcome {
  const account = findAccountNamedBy(authorization, ACCESS_TOKEN_PREFIX);
  if (account === null) return { answer: INVALID_TOKEN, playlist: null };
  return {
    answer: { status: HTTP_CREATED, body: { id: requested.id } },
    playlist: { ...requested, accountId: account.accountId, trackUris: [] },
  };
}

function applyEdit(playlist: FakePlaylist, edit: FakePlaylistEdit): FakePlaylistOutcome {
  if (edit.kind === 'rename') {
    return { answer: { status: HTTP_OK, body: null }, playlist: { ...playlist, name: edit.name } };
  }
  const keptUris = edit.kind === 'add' ? playlist.trackUris : [];
  return {
    answer: {
      status: edit.kind === 'add' ? HTTP_CREATED : HTTP_OK,
      body: { snapshot_id: 'fake-snapshot' },
    },
    playlist: { ...playlist, trackUris: [...keptUris, ...edit.uris] },
  };
}

// @FollowsBlueprint core-decision
export function editFakePlaylist(
  authorization: string,
  playlist: FakePlaylist | null,
  edit: FakePlaylistEdit,
): FakePlaylistOutcome {
  const account = findAccountNamedBy(authorization, ACCESS_TOKEN_PREFIX);
  if (account === null) return { answer: INVALID_TOKEN, playlist: null };
  if (playlist === null) return { answer: refuse(HTTP_NOT_FOUND, 'Not found'), playlist: null };
  if (playlist.accountId !== account.accountId) {
    return { answer: refuse(HTTP_FORBIDDEN, 'Not the owner'), playlist: null };
  }
  return applyEdit(playlist, edit);
}

export interface FakeConnectionRow {
  readonly accountId: string;
  readonly accountName: string;
  readonly refreshToken: string;
  readonly authorizedAt: Date;
  readonly refusedAt: Date | null;
}

// @FollowsBlueprint core-projection
export function buildFakeConnection(
  status: FakeConnectionStatus,
  now: Date,
): FakeConnectionRow | null {
  if (status === 'none') return null;
  const [{ accountId, accountName }] = FAKE_ACCOUNTS;
  return {
    accountId,
    accountName,
    refreshToken: `${REFRESH_TOKEN_PREFIX}${accountId}`,
    authorizedAt: now,
    refusedAt: status === 'expired' ? now : null,
  };
}
