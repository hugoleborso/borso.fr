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
  type OAuthExecutor,
  runInOAuthTransaction,
  updateGrantLastUse,
} from './oauth.repository';
import type { TokenRequest } from './oauth.schema';
import {
  type AccessGrant,
  AssistantTokenReplayedError,
  type OAuthErrorCode,
  type StoredAssistantGrant,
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
  type PresentedRefresh,
  readRefreshTokenFamily,
  type RefreshVerdict,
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

async function spendAuthorizationCode(
  executor: OAuthExecutor,
  exchange: CodeExchange,
  now: Date,
): Promise<TokenOutcome> {
  const stored = await claimAuthorizationCode(executor, hashToken(exchange.code));
  if (stored === null || !isCodeExchangeAccepted(stored, exchange, now)) return INVALID_GRANT;
  const refreshFamily = mintOpaqueToken();
  const minted = mintTokens(refreshFamily);
  await insertAssistantGrant(executor, {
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

async function exchangeAuthorizationCode(exchange: CodeExchange, now: Date): Promise<TokenOutcome> {
  return await claimingOrLosing(
    async () =>
      await runInOAuthTransaction(
        async (executor) => await spendAuthorizationCode(executor, exchange, now),
      ),
    INVALID_GRANT,
  );
}

interface RefreshExchange {
  readonly refreshToken: string;
  readonly clientId: string;
  readonly now: Date;
  readonly reportFailure: ReportFailure;
}

interface JudgedRefresh {
  readonly grant: StoredAssistantGrant;
  readonly verdict: RefreshVerdict;
}

async function judgeStoredRefresh(
  refreshFamilyHash: string,
  presented: PresentedRefresh,
  now: Date,
): Promise<JudgedRefresh | null> {
  const grant = await findGrantByRefreshFamily(refreshFamilyHash);
  if (grant === null) return null;
  return { grant, verdict: judgeRefresh(grant, presented, now) };
}

async function refuseRefresh(
  judged: JudgedRefresh,
  reportFailure: ReportFailure,
): Promise<TokenOutcome> {
  const isReplayed = judged.verdict === 'replayed';
  const isRevoked = isReplayed || judged.verdict === 'revoke';
  if (isRevoked) await deleteGrant(judged.grant.id);
  if (isReplayed) await reportFailure(new AssistantTokenReplayedError(judged.grant.clientId));
  return INVALID_GRANT;
}

async function exchangeRefreshToken(exchange: RefreshExchange): Promise<TokenOutcome> {
  const refreshFamily = readRefreshTokenFamily(exchange.refreshToken);
  if (refreshFamily === null) return INVALID_GRANT;
  const refreshFamilyHash = hashToken(refreshFamily);
  const presented = {
    refreshTokenHash: hashToken(exchange.refreshToken),
    clientId: exchange.clientId,
  };
  const judged = await judgeStoredRefresh(refreshFamilyHash, presented, exchange.now);
  if (judged === null) return INVALID_GRANT;
  if (judged.verdict !== 'rotate') return await refuseRefresh(judged, exchange.reportFailure);
  const minted = mintTokens(refreshFamily);
  const rotation = {
    grantId: judged.grant.id,
    presentedRefreshTokenHash: presented.refreshTokenHash,
    refreshTokenHash: minted.refreshTokenHash,
    accessTokenHash: minted.accessTokenHash,
    ...selectTokenExpiries(exchange.now),
  };
  const hasRotated = await claimingOrLosing(async () => await hasRotatedGrant(rotation), false);
  if (hasRotated) return { kind: 'issued', tokens: minted.response };
  const rejudged = await judgeStoredRefresh(refreshFamilyHash, presented, exchange.now);
  if (rejudged === null) return INVALID_GRANT;
  return await refuseRefresh(rejudged, exchange.reportFailure);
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
