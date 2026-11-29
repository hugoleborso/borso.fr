import { randomBytes, randomUUID } from 'node:crypto';
import { readBearerToken } from '../helpers/http/bearer-token.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { isRetryableConflict } from '../memory/memory-changes.core';
import { readOAuthIssuer } from './oauth.environment';
import {
  claimAuthorizationCode,
  deleteGrant,
  deleteGrantHoldingToken,
  findGrantByAccessTokenHash,
  findGrantByRefreshFamily,
  hasRotatedGrant,
  insertAssistantGrant,
  updateGrantLastUse,
} from './oauth.repository';
import type { TokenRequest } from './oauth.schema';
import {
  type AccessGrant,
  AssistantTokenReplayedError,
  type OAuthErrorCode,
  type TokenResponse,
} from './oauth.types';
import {
  buildBearerChallenge,
  buildTokenResponse,
  composeRefreshToken,
  hashToken,
  isAccessGrantLive,
  isCodeExchangeAccepted,
  judgeRefresh,
  readRefreshTokenFamily,
  readTokenGrant,
  selectTokenExpiries,
} from './token.core';

const OPAQUE_TOKEN_BYTES = 32;
const LAST_USE_CONFLICT_FIELD = 'oauth.last_use_conflict';

export type ReportFailure = (error: unknown) => Promise<void>;

export function mintOpaqueToken(): string {
  return randomBytes(OPAQUE_TOKEN_BYTES).toString('base64url');
}

export type TokenOutcome =
  | { kind: 'issued'; tokens: TokenResponse }
  | { kind: 'refused'; error: OAuthErrorCode };

const INVALID_GRANT: TokenOutcome = { kind: 'refused', error: 'invalid_grant' };

interface MintedTokens {
  readonly response: TokenResponse;
  readonly accessTokenHash: string;
  readonly refreshTokenHash: string;
}

function mintTokens(refreshFamily: string): MintedTokens {
  const accessToken = mintOpaqueToken();
  const refreshToken = composeRefreshToken(refreshFamily, mintOpaqueToken());
  return {
    response: buildTokenResponse(accessToken, refreshToken),
    accessTokenHash: hashToken(accessToken),
    refreshTokenHash: hashToken(refreshToken),
  };
}

async function claimingOrLosing<Claimed>(
  claim: () => Promise<Claimed>,
  lost: Claimed,
): Promise<Claimed> {
  try {
    return await claim();
  } catch (error) {
    if (!isRetryableConflict(error)) throw error;
    return lost;
  }
}

interface CodeExchange {
  readonly code: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly codeVerifier: string;
}

async function exchangeAuthorizationCode(exchange: CodeExchange, now: Date): Promise<TokenOutcome> {
  const codeHash = hashToken(exchange.code);
  const stored = await claimingOrLosing(async () => await claimAuthorizationCode(codeHash), null);
  if (stored === null || !isCodeExchangeAccepted(stored, exchange, now)) return INVALID_GRANT;
  const refreshFamily = mintOpaqueToken();
  const minted = mintTokens(refreshFamily);
  await insertAssistantGrant({
    id: randomUUID(),
    clientId: stored.clientId,
    refreshFamily: hashToken(refreshFamily),
    refreshTokenHash: minted.refreshTokenHash,
    accessTokenHash: minted.accessTokenHash,
    createdAt: now,
    ...selectTokenExpiries(now),
  });
  return { kind: 'issued', tokens: minted.response };
}

interface RefreshExchange {
  readonly refreshToken: string;
  readonly clientId: string;
  readonly now: Date;
  readonly reportFailure: ReportFailure;
}

async function exchangeRefreshToken(exchange: RefreshExchange): Promise<TokenOutcome> {
  const refreshFamily = readRefreshTokenFamily(exchange.refreshToken);
  if (refreshFamily === null) return INVALID_GRANT;
  const grant = await findGrantByRefreshFamily(hashToken(refreshFamily));
  if (grant === null) return INVALID_GRANT;
  const presentedHash = hashToken(exchange.refreshToken);
  const verdict = judgeRefresh(
    grant,
    { refreshTokenHash: presentedHash, clientId: exchange.clientId },
    exchange.now,
  );
  if (verdict === 'unknown') return INVALID_GRANT;
  const isReplayed = verdict === 'replayed';
  if (isReplayed) {
    await deleteGrant(grant.id);
    await exchange.reportFailure(new AssistantTokenReplayedError(grant.clientId));
    return INVALID_GRANT;
  }
  const isRevoked = verdict === 'revoke';
  if (isRevoked) {
    await deleteGrant(grant.id);
    return INVALID_GRANT;
  }
  const minted = mintTokens(refreshFamily);
  const rotation = {
    grantId: grant.id,
    presentedRefreshTokenHash: presentedHash,
    refreshTokenHash: minted.refreshTokenHash,
    accessTokenHash: minted.accessTokenHash,
    ...selectTokenExpiries(exchange.now),
  };
  const hasRotated = await claimingOrLosing(async () => await hasRotatedGrant(rotation), false);
  if (!hasRotated) return INVALID_GRANT;
  return { kind: 'issued', tokens: minted.response };
}

export interface ExchangeTokenParams {
  readonly request: TokenRequest;
  readonly now: Date;
  readonly reportFailure: ReportFailure;
}

// @FollowsBlueprint service-clock-injected
export async function exchangeToken(params: ExchangeTokenParams): Promise<TokenOutcome> {
  const grant = readTokenGrant(params.request, readOAuthIssuer());
  if (grant.kind === 'refused') return grant;
  if (grant.kind === 'authorization-code') {
    return await exchangeAuthorizationCode(grant, params.now);
  }
  return await exchangeRefreshToken({
    refreshToken: grant.refreshToken,
    clientId: grant.clientId,
    now: params.now,
    reportFailure: params.reportFailure,
  });
}

export async function revokeToken(token: string): Promise<void> {
  await deleteGrantHoldingToken(hashToken(token));
}

export type BearerVerdict =
  | { kind: 'authenticated'; grantId: string }
  | { kind: 'refused'; challenge: string };

async function recordGrantUse(grant: AccessGrant, now: Date): Promise<void> {
  try {
    await updateGrantLastUse(grant.id, now);
  } catch (error) {
    if (!isRetryableConflict(error)) throw error;
    addWideEventFields({ [LAST_USE_CONFLICT_FIELD]: grant.id });
  }
}

// @FollowsBlueprint service-clock-injected
export async function authenticateAccessToken(
  authorization: string | undefined,
  now: Date,
): Promise<BearerVerdict> {
  const refused: BearerVerdict = {
    kind: 'refused',
    challenge: buildBearerChallenge(readOAuthIssuer()),
  };
  const token = readBearerToken(authorization ?? '');
  if (token === null) return refused;
  const grant = await findGrantByAccessTokenHash(hashToken(token));
  if (grant === null || !isAccessGrantLive(grant, now)) return refused;
  await recordGrantUse(grant, now);
  return { kind: 'authenticated', grantId: grant.id };
}
