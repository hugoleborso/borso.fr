import { hashTokenHex } from '@borso/shared/account-handling/token-hash';
import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import { answerOAuthRequest, isAttemptOverBudget } from '../auth/auth.service';
import {
  consentAsOwner,
  startConsentAssertion,
  verifyConsentAssertion,
} from '../auth/consent-assertion.service';
import { TalosError } from '../helpers/errors/talos-error.types';
import { readBearerToken } from '../helpers/http/bearer-token.core';
import { parseJsonOrNull } from '../helpers/json/json.core';
import { reportUnhandledError } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  type AuthorizationVerdict,
  buildAuthorizationErrorLocation,
  buildRefusalLocation,
  describeAssistantGrant,
  describeAuthorizationServer,
  describeProtectedResource,
  judgeAuthorizationRequest,
  judgeClientRegistration,
  readQueryParameters,
  selectSweepFloor,
  withConsentPrompt,
} from './oauth.core';
import { readOAuthIssuer } from './oauth.environment';
import {
  deleteClientsWithoutGrantRegisteredBefore,
  deleteTokensOfGrantClient,
  findAssistantClient,
  findGrantUseOfAccessToken,
  findLiveAccessTokenOwner,
  findRefreshTokenByHash,
  listGrants,
  recordGrantUseAt,
  revokeTokensOfClient,
} from './oauth.repository';
import {
  type AuthorizationQuery,
  authorizationQuerySchema,
  type ClientRegistration,
} from './oauth.schema';
import {
  AssistantTokenReplayedError,
  type ConsentOptions,
  type ListedAssistantGrant,
} from './oauth.types';
import { buildRedirectLocation } from './redirect-uri.core';
import {
  buildBearerChallenge,
  isGrantRefusal,
  isLastUseStale,
  isReplayedRefresh,
  isUnknownTokenRevocation,
  type PresentedRefresh,
  readPresentedRefresh,
  type TokenRefusal,
} from './token.core';

// @FollowsBlueprint service-facade-reexport
export { readClientAddress } from '@borso/shared/http/client-address';

export type ReportFailure = (error: unknown) => Promise<void>;

export const reportFailureToErrorTracking: ReportFailure = reportUnhandledError;

const REGISTER_PATH = '/oauth/register';
const JSON_CONTENT_TYPE = 'application/json';

export function describeAuthorizationServerMetadata() {
  return describeAuthorizationServer(readOAuthIssuer());
}

export function describeProtectedResourceMetadata() {
  return describeProtectedResource(readOAuthIssuer());
}

export type RegistrationOutcome =
  | { kind: 'registered'; response: Response }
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
  const verdict = judgeClientRegistration(params.registration);
  if (verdict.kind === 'invalid-redirect-uri') return verdict;
  const isLimited = await isAttemptOverBudget(
    params.clientAddress,
    'client-registration',
    params.now,
  );
  if (isLimited) return { kind: 'rate-limited' };
  await deleteClientsWithoutGrantRegisteredBefore(selectSweepFloor(params.now));
  const request = new Request(`${readOAuthIssuer()}${REGISTER_PATH}`, {
    method: 'POST',
    headers: { 'content-type': JSON_CONTENT_TYPE },
    body: JSON.stringify(verdict.registration),
  });
  return { kind: 'registered', response: await answerOAuthRequest(request) };
}

async function judgeQuery(
  query: AuthorizationQuery,
  issuer: string,
): Promise<AuthorizationVerdict> {
  const client = query.client_id === undefined ? null : await findAssistantClient(query.client_id);
  return judgeAuthorizationRequest(query, client, issuer);
}

export function locateMalformedAuthorization(): string {
  return buildAuthorizationErrorLocation(readOAuthIssuer(), 'invalid_request');
}

export type AuthorizationOutcome =
  | { kind: 'redirect'; location: string }
  | { kind: 'answered'; response: Response };

export async function beginAuthorization(
  query: AuthorizationQuery,
  request: Request,
): Promise<AuthorizationOutcome> {
  const issuer = readOAuthIssuer();
  const verdict = await judgeQuery(query, issuer);
  if (verdict.kind === 'refused') {
    return { kind: 'redirect', location: buildAuthorizationErrorLocation(issuer, verdict.error) };
  }
  if (verdict.kind === 'redirect-with-error') {
    return {
      kind: 'redirect',
      location: buildRedirectLocation(verdict.redirectUri, {
        error: verdict.error,
        state: verdict.state,
      }),
    };
  }
  const forwarded = new Request(withConsentPrompt(request.url), { headers: request.headers });
  return { kind: 'answered', response: await answerOAuthRequest(forwarded) };
}

async function readValidRequest(oauthQuery: string) {
  const query = authorizationQuerySchema.safeParse(readQueryParameters(oauthQuery));
  if (!query.success) throw new TalosError('invalid-authorization-request');
  const verdict = await judgeQuery(query.data, readOAuthIssuer());
  if (verdict.kind !== 'valid') throw new TalosError('invalid-authorization-request');
  return verdict.request;
}

// @FollowsBlueprint service-orchestration
export async function startConsent(oauthQuery: string, now: Date): Promise<ConsentOptions> {
  const request = await readValidRequest(oauthQuery);
  const client = await findAssistantClient(request.clientId);
  if (client === null) throw new TalosError('invalid-authorization-request');
  return {
    clientName: client.name,
    options: await startConsentAssertion(now),
    refusalRedirect: buildRefusalLocation(request),
  };
}

export interface ApproveConsentParams {
  readonly oauthQuery: string;
  readonly response: unknown;
  readonly clientAddress: string;
  readonly now: Date;
}

export async function approveConsent(
  params: ApproveConsentParams,
): Promise<{ redirectTo: string }> {
  await readValidRequest(params.oauthQuery);
  await verifyConsentAssertion({
    response: params.response,
    clientAddress: params.clientAddress,
    now: params.now,
  });
  return { redirectTo: await consentAsOwner(params.oauthQuery) };
}

export interface ExchangeTokenParams {
  readonly request: Request;
  readonly now: Date;
  readonly reportFailure: ReportFailure;
}

async function readRefusal(response: Response): Promise<TokenRefusal> {
  return { status: response.status, body: parseJsonOrNull(await response.clone().text()) };
}

async function answerRefresh(
  presented: PresentedRefresh,
  params: ExchangeTokenParams,
): Promise<Response> {
  const tokenHash = hashTokenHex(presented.refreshToken);
  const before = await findRefreshTokenByHash(tokenHash);
  const response = await answerOAuthRequest(params.request);
  const isRefused = isGrantRefusal(await readRefusal(response));
  if (!isRefused) return response;
  const isReplayed = isReplayedRefresh(presented, before, await findRefreshTokenByHash(tokenHash));
  if (!isReplayed) return response;
  await revokeTokensOfClient(presented.clientId, params.now);
  await params.reportFailure(new AssistantTokenReplayedError(presented.clientId));
  return response;
}

// @FollowsBlueprint service-clock-injected
export async function exchangeToken(params: ExchangeTokenParams): Promise<Response> {
  const presented = readPresentedRefresh(new URLSearchParams(await params.request.clone().text()));
  if (presented === null) return await answerOAuthRequest(params.request);
  return await answerRefresh(presented, params);
}

const EMPTY_REVOCATION_ANSWER = '{}';

export async function revokeToken(request: Request): Promise<Response> {
  const response = await answerOAuthRequest(request);
  const isUnknownToken = isUnknownTokenRevocation(await readRefusal(response));
  if (!isUnknownToken) return response;
  return new Response(EMPTY_REVOCATION_ANSWER, {
    status: 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

export type BearerVerdict = { kind: 'authenticated' } | { kind: 'refused'; challenge: string };

async function recordGrantUse(token: string, now: Date): Promise<void> {
  const use = await findGrantUseOfAccessToken(hashTokenHex(token));
  if (use === null || !isLastUseStale(use.lastUsedAt, now)) return;
  try {
    await recordGrantUseAt(use.clientId, now);
  } catch (error) {
    if (!isConflictAbort(error)) throw error;
    addWideEventFields({ 'oauth.last_use_conflict_client_id': use.clientId });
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
  const owner = await findLiveAccessTokenOwner(token, now);
  if (owner === null) return refused;
  await recordGrantUse(token, now);
  return { kind: 'authenticated' };
}

export async function listAssistantGrants(now: Date): Promise<ListedAssistantGrant[]> {
  const grants = await listGrants(now);
  return grants.map(describeAssistantGrant);
}

export async function revokeAssistantGrant(grantId: string): Promise<void> {
  await deleteTokensOfGrantClient(grantId);
}
