import { randomUUID } from 'node:crypto';
import { startPasskeyAssertion, verifyPasskeyAssertion } from '../auth/auth.service';
import { hashIp } from '../auth/ip-hash.utils';
import { TalosError } from '../helpers/errors/talos-error.types';
import { reportUnhandledError } from '../helpers/observability/error-reporting.adapter';
import {
  type AuthorizationVerdict,
  buildConsentLocation,
  buildRefusalLocation,
  describeAuthorizationServer,
  describeProtectedResource,
  isRegistrationLimited,
  judgeAuthorizationRequest,
  judgeClientRegistration,
  selectCodeExpiry,
  selectRegistrationWindowFloor,
  selectSweepFloor,
} from './oauth.core';
import { readOAuthIssuer } from './oauth.environment';
import {
  countClientsRegisteredFromSince,
  deleteAuthorizationCodesExpiredBefore,
  deleteClientsWithoutGrantRegisteredBefore,
  deleteGrant,
  findAssistantClient,
  insertAssistantClient,
  insertAuthorizationCode,
  listGrants,
} from './oauth.repository';
import type { AuthorizationQuery, ClientRegistration } from './oauth.schema';
import type {
  AuthorizationRequest,
  ConsentOptions,
  OAuthErrorCode,
  RegisteredClientInformation,
} from './oauth.types';
import { buildRedirectLocation } from './redirect-uri.core';
import { hashToken } from './token.core';
import { mintOpaqueToken, type ReportFailure } from './token.service';

// @FollowsBlueprint service-facade-reexport
export { readClientAddress } from '../helpers/client-address/client-address.environment';
export {
  authenticateAccessToken,
  exchangeToken,
  type ReportFailure,
  revokeToken,
} from './token.service';

export const reportFailureToErrorTracking: ReportFailure = reportUnhandledError;

export function describeAuthorizationServerMetadata() {
  return describeAuthorizationServer(readOAuthIssuer());
}

export function describeProtectedResourceMetadata() {
  return describeProtectedResource(readOAuthIssuer());
}

export type RegistrationOutcome =
  | { kind: 'registered'; information: RegisteredClientInformation }
  | { kind: 'rate-limited' }
  | { kind: 'invalid-redirect-uri' };

export interface RegisterAssistantClientParams {
  readonly registration: ClientRegistration;
  readonly clientAddress: string;
  readonly now: Date;
}

// @FollowsBlueprint service-clock-injected
export async function registerAssistantClient(
  params: RegisterAssistantClientParams,
): Promise<RegistrationOutcome> {
  const registeredFrom = hashIp(params.clientAddress);
  const registeredInWindow = await countClientsRegisteredFromSince(
    registeredFrom,
    selectRegistrationWindowFloor(params.now),
  );
  const isLimited = isRegistrationLimited(registeredInWindow);
  if (isLimited) return { kind: 'rate-limited' };
  const verdict = judgeClientRegistration(params.registration, randomUUID(), params.now);
  if (verdict.kind === 'invalid-redirect-uri') return verdict;
  await deleteClientsWithoutGrantRegisteredBefore(selectSweepFloor(params.now));
  await insertAssistantClient(verdict.client, { registeredAt: params.now, registeredFrom });
  return { kind: 'registered', information: verdict.information };
}

async function judgeQuery(
  query: AuthorizationQuery,
  issuer: string,
): Promise<AuthorizationVerdict> {
  const client = query.client_id === undefined ? null : await findAssistantClient(query.client_id);
  return judgeAuthorizationRequest(query, client, issuer);
}

export type AuthorizationStart =
  | { kind: 'redirect'; location: string }
  | { kind: 'refused'; error: OAuthErrorCode };

export async function beginAuthorization(query: AuthorizationQuery): Promise<AuthorizationStart> {
  const issuer = readOAuthIssuer();
  const verdict = await judgeQuery(query, issuer);
  if (verdict.kind === 'refused') return verdict;
  if (verdict.kind === 'redirect-with-error') {
    return {
      kind: 'redirect',
      location: buildRedirectLocation(verdict.redirectUri, {
        error: verdict.error,
        state: verdict.state,
      }),
    };
  }
  return { kind: 'redirect', location: buildConsentLocation(issuer, query) };
}

async function readValidRequest(query: AuthorizationQuery): Promise<AuthorizationRequest> {
  const verdict = await judgeQuery(query, readOAuthIssuer());
  if (verdict.kind !== 'valid') throw new TalosError('invalid-authorization-request');
  return verdict.request;
}

// @FollowsBlueprint service-orchestration
export async function startConsent(query: AuthorizationQuery, now: Date): Promise<ConsentOptions> {
  const request = await readValidRequest(query);
  const client = await findAssistantClient(request.clientId);
  if (client === null) throw new TalosError('invalid-authorization-request');
  return {
    clientName: client.name,
    options: await startPasskeyAssertion(now, 'consent'),
    refusalRedirect: buildRefusalLocation(request),
  };
}

export interface ApproveConsentParams {
  readonly query: AuthorizationQuery;
  readonly response: unknown;
  readonly clientAddress: string;
  readonly now: Date;
}

export async function approveConsent(
  params: ApproveConsentParams,
): Promise<{ redirectTo: string }> {
  const request = await readValidRequest(params.query);
  await verifyPasskeyAssertion({
    response: params.response,
    clientAddress: params.clientAddress,
    now: params.now,
    purpose: 'consent',
  });
  const code = mintOpaqueToken();
  await deleteAuthorizationCodesExpiredBefore(params.now);
  await insertAuthorizationCode(hashToken(code), {
    clientId: request.clientId,
    redirectUri: request.redirectUri,
    codeChallenge: request.codeChallenge,
    expiresAt: selectCodeExpiry(params.now),
  });
  return { redirectTo: buildRedirectLocation(request.redirectUri, { code, state: request.state }) };
}

export interface ListedAssistantGrant {
  readonly id: string;
  readonly clientName: string;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
}

export async function listAssistantGrants(): Promise<ListedAssistantGrant[]> {
  const grants = await listGrants();
  return grants.map((grant) => ({
    id: grant.id,
    clientName: grant.clientName,
    createdAt: grant.createdAt.toISOString(),
    lastUsedAt: grant.lastUsedAt?.toISOString() ?? null,
  }));
}

export async function revokeAssistantGrant(grantId: string): Promise<void> {
  await deleteGrant(grantId);
}
