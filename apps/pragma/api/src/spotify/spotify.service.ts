import { randomUUID } from 'node:crypto';
import { getAppConfig } from '../auth/auth.service';
import {
  reportTaggedFailure,
  type TaggedFailure,
} from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { runSpotifyLookupPass } from '../songs/spotify-lookup-pass.service';
import { exchangeCode, holdAccessToken, readProfile } from './spotify-account.adapter';
import { findSpotifyReach, type SpotifyOptions } from './spotify-access.service';
import {
  buildAuthorizeAddress,
  buildBandAddress,
  selectReturnDecision,
  type SpotifyReturn,
} from './spotify-authorization.core';
import {
  hasAccountChanged,
  projectConnectionView,
  type SpotifyConnectionView,
} from './spotify-connection.core';
import { readSiteOrigin, readSpotifyAccountsOrigin } from './spotify.environment';
import { findConnection, saveConnection } from './spotify.repository';
import { buildSpotifyState, verifySpotifyState } from './spotify-state.utils';

export type { SpotifyOptions } from './spotify-access.service';
export type ReportFailure = (failure: TaggedFailure) => void;

const CALLBACK_FAILED = 'spotify-callback-failed';

export async function readConnectionView(
  now: Date,
  options: SpotifyOptions,
): Promise<SpotifyConnectionView> {
  const [reach, connection] = await Promise.all([findSpotifyReach(options), findConnection()]);
  const view = projectConnectionView({ canReachSpotify: reach !== null, connection, now });
  addWideEventFields({ 'spotify_connection.status': view.status });
  return view;
}

export type AuthorizationStart =
  | { readonly kind: 'ok'; readonly authorizeUrl: string }
  | { readonly kind: 'spotify-unavailable' };

export async function startAuthorization(
  memberId: string,
  now: Date,
  options: SpotifyOptions,
): Promise<AuthorizationStart> {
  const reach = await findSpotifyReach(options);
  addWideEventFields({ 'spotify_connection.can_reach_spotify': reach !== null });
  if (reach === null) return { kind: 'spotify-unavailable' };
  const config = await getAppConfig();
  if (config === null) throw new Error('auth is not bootstrapped');
  const state = buildSpotifyState(config.hmacKey, {
    memberId,
    nonce: randomUUID(),
    nowMillis: now.getTime(),
  });
  const authorizeUrl = buildAuthorizeAddress({
    accountsOrigin: readSpotifyAccountsOrigin(),
    clientId: reach.credentials.clientId,
    redirectUri: reach.redirectUri,
    state,
  });
  return { kind: 'ok', authorizeUrl };
}

export interface AuthorizationReturnParams {
  readonly spotifyReturn: SpotifyReturn;
  readonly now: Date;
  readonly options: SpotifyOptions;
  readonly reportFailure: ReportFailure | undefined;
}

type ReturnSettlement =
  | { readonly kind: 'connected' }
  | { readonly kind: 'declined' }
  | { readonly kind: 'failed'; readonly reason: string };

async function connectAccount(
  code: string,
  now: Date,
  options: SpotifyOptions,
): Promise<ReturnSettlement> {
  const reach = await findSpotifyReach(options);
  if (reach === null) return { kind: 'failed', reason: 'spotify-unavailable' };
  const { credentials, redirectUri } = reach;
  const grant = await exchangeCode({ code, redirectUri }, credentials, options);
  if (grant.kind !== 'ok') return { kind: 'failed', reason: 'code-refused' };
  const { token, refreshToken } = grant;
  if (refreshToken === null) return { kind: 'failed', reason: 'no-refresh-token' };
  const profile = await readProfile(token.accessToken, options);
  if (profile.kind === 'refused') return { kind: 'failed', reason: 'profile-refused' };
  const { accountId, accountName } = profile;
  const previous = await findConnection();
  await saveConnection({ accountId, accountName, refreshToken, authorizedAt: now });
  holdAccessToken({ refreshToken, token }, options);
  addWideEventFields({
    'spotify_connection.status': 'connected',
    'spotify_connection.account_changed': hasAccountChanged(previous, accountId),
  });
  await runSpotifyLookupPass({ firstSongIds: [], now, options });
  return { kind: 'connected' };
}

async function settleReturn(params: AuthorizationReturnParams): Promise<ReturnSettlement> {
  const { spotifyReturn, now, options } = params;
  const config = await getAppConfig();
  if (config === null) return { kind: 'failed', reason: 'not-bootstrapped' };
  const verdict = verifySpotifyState(spotifyReturn.state, config.hmacKey, now.getTime());
  if (!verdict.ok) return { kind: 'failed', reason: `state-${verdict.reason}` };
  addWideEventFields({ 'member.id': verdict.memberId });
  const decision = selectReturnDecision(spotifyReturn);
  if (decision.kind === 'declined') return { kind: 'declined' };
  if (decision.kind === 'failed') return { kind: 'failed', reason: 'approval-refused' };
  return await connectAccount(decision.code, now, options);
}

function reportFailedReturn(settlement: ReturnSettlement, reportFailure: ReportFailure): void {
  if (settlement.kind !== 'failed') return;
  addWideEventFields({ 'spotify_connection.failure_reason': settlement.reason });
  reportFailure({ name: CALLBACK_FAILED, tags: { reason: settlement.reason } });
}

// @FollowsBlueprint service-orchestration
export async function completeAuthorization(params: AuthorizationReturnParams): Promise<string> {
  const settlement = await settleReturn(params);
  addWideEventFields({ 'spotify_connection.outcome': settlement.kind });
  reportFailedReturn(settlement, params.reportFailure ?? reportTaggedFailure);
  return buildBandAddress(readSiteOrigin(), settlement.kind);
}

export function answerUnreadableReturn(): string {
  addWideEventFields({
    'spotify_connection.outcome': 'failed',
    'spotify_connection.failure_reason': 'unreadable-return',
  });
  return buildBandAddress(readSiteOrigin(), 'failed');
}
