import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import {
  answerOAuthRequest,
  consumeAttempt,
  decideAssistantConsent,
} from '../auth/credentials.service';
import { ASSISTANT_REGISTRATION_BUDGET } from '../auth/rate-limit.utils';
import type { DatabaseExecutor } from '../database/client';
import {
  reportTaggedFailure,
  type TaggedFailure,
} from '../helpers/observability/error-reporting.adapter';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  classifyTokenAnswer,
  describeAuthorizationServer,
  describeProtectedResource,
  judgeClientRegistration,
  nameGrantType,
  readErrorPageRefusal,
  readOAuthErrorCode,
  selectSweepFloor,
  summarizeAssistantGrant,
  withConsentPrompt,
} from './oauth.core';
import { readOAuthOrigins } from './oauth.environment';
import {
  deleteAssistantStateOfMemberWithin,
  deleteClientsWithoutGrantCreatedBefore,
  deleteGrantOfMember,
  findAssistantClientName,
  findGrantUseOfAccessToken,
  findMemberFirstName,
  findMemberOfAccessToken,
  listGrantsOfMember,
  recordGrantUseAt,
} from './oauth.repository';
import type { AuthorizationQuery, ClientRegistration, TokenRequest } from './oauth.schema';
import type { AssistantGrantSummary, ConsentDecision } from './oauth.types';
import { buildBearerChallenge, isLastUseStale, readBearerToken } from './token.core';

const REGISTRATION_RATE_LIMITED_FAILURE = 'OAuthRegistrationRateLimited';
const TOKEN_REFUSED_FAILURE = 'OAuthTokenRefused';
const UNKNOWN_CLIENT = 'unknown';
const JSON_CONTENT_TYPE = 'application/json';
const FORM_CONTENT_TYPE = 'application/x-www-form-urlencoded';
const POST_METHOD = 'POST';
const FIRST_FAILED_STATUS = 500;

// @FollowsBlueprint service-facade-reexport
export { readClientAddress } from '@borso/shared/http/client-address';

export type ReportFailure = (failure: TaggedFailure) => void;

export const reportFailureToErrorTracking: ReportFailure = reportTaggedFailure;

function readAuthorizationServerIssuer(): string {
  return readOAuthOrigins().issuer;
}

export function describeAuthorizationServerMetadata() {
  return describeAuthorizationServer(readAuthorizationServerIssuer());
}

export function describeProtectedResourceMetadata() {
  return describeProtectedResource(readAuthorizationServerIssuer());
}

function buildForwardedRequest(original: Request, contentType: string, body: string): Request {
  const headers = new Headers(original.headers);
  headers.set('content-type', contentType);
  headers.delete('content-length');
  return new Request(original.url, { method: POST_METHOD, headers, body });
}

export type AuthorizationAnswer =
  | { kind: 'answered'; response: Response }
  | { kind: 'refused'; error: string };

export async function answerAuthorization(request: Request): Promise<AuthorizationAnswer> {
  const response = await answerOAuthRequest(
    new Request(withConsentPrompt(request.url), { headers: request.headers }),
  );
  const error = readErrorPageRefusal(
    response.headers.get('location') ?? '',
    readAuthorizationServerIssuer(),
  );
  return error === null ? { kind: 'answered', response } : { kind: 'refused', error };
}

export type RegistrationOutcome =
  | { kind: 'answered'; response: Response }
  | { kind: 'rate-limited' }
  | { kind: 'invalid-redirect-uri' };

export interface RegisterAssistantClientParams {
  readonly registration: ClientRegistration;
  readonly request: Request;
  readonly clientAddress: string;
  readonly now: Date;
  readonly reportFailure: ReportFailure;
}

// @FollowsBlueprint service-clock-injected
export async function registerAssistantClient(
  params: RegisterAssistantClientParams,
): Promise<RegistrationOutcome> {
  const attempt = await consumeAttempt(
    ASSISTANT_REGISTRATION_BUDGET,
    params.clientAddress,
    params.now,
  );
  if (attempt.isLimited) {
    params.reportFailure({ name: REGISTRATION_RATE_LIMITED_FAILURE, tags: {} });
    return { kind: 'rate-limited' };
  }
  const verdict = judgeClientRegistration(params.registration);
  addWideEventFields({ 'oauth.registration': verdict.kind });
  if (verdict.kind === 'invalid-redirect-uri') return verdict;
  await deleteClientsWithoutGrantCreatedBefore(selectSweepFloor(params.now));
  const response = await answerOAuthRequest(
    buildForwardedRequest(params.request, JSON_CONTENT_TYPE, JSON.stringify(verdict.registration)),
  );
  if (response.ok) recordProductEvent({ event: 'assistant_client_registered' });
  return { kind: 'answered', response };
}

async function readRefusalOf(response: Response): Promise<string | null> {
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  return readOAuthErrorCode(body);
}

export interface ExchangeTokenParams {
  readonly request: Request;
  readonly form: TokenRequest;
  readonly reportFailure: ReportFailure;
}

function toFormBody(form: Readonly<Record<string, string | undefined>>): string {
  const body = new URLSearchParams();
  for (const [name, value] of Object.entries(form)) {
    if (value !== undefined) body.set(name, value);
  }
  return body.toString();
}

export async function exchangeToken(params: ExchangeTokenParams): Promise<Response> {
  addWideEventFields({ 'oauth.grant_type': nameGrantType(params.form.grant_type) });
  const response = await answerOAuthRequest(
    buildForwardedRequest(params.request, FORM_CONTENT_TYPE, toFormBody(params.form)),
  );
  const refusal = response.ok ? null : await readRefusalOf(response);
  addWideEventFields({ 'oauth.refusal': refusal });
  const answer = classifyTokenAnswer(response.ok, params.form.grant_type, refusal);
  const isGrantCreated = answer === 'grant-created';
  const isGrantRefused = answer === 'grant-refused';
  if (isGrantCreated) recordProductEvent({ event: 'assistant_grant_created' });
  if (isGrantRefused) {
    params.reportFailure({
      name: TOKEN_REFUSED_FAILURE,
      tags: { 'oauth.client': params.form.client_id ?? UNKNOWN_CLIENT },
    });
  }
  return response;
}

export type TokenRevocationOutcome = { kind: 'done' } | { kind: 'failed'; response: Response };

export async function revokeToken(
  request: Request,
  form: Readonly<Record<string, string | undefined>>,
): Promise<TokenRevocationOutcome> {
  const response = await answerOAuthRequest(
    buildForwardedRequest(request, FORM_CONTENT_TYPE, toFormBody(form)),
  );
  if (response.status >= FIRST_FAILED_STATUS) return { kind: 'failed', response };
  if (response.ok) recordProductEvent({ event: 'assistant_grant_revoked', via: 'client' });
  return { kind: 'done' };
}

export type ConsentDescription =
  | { kind: 'described'; clientName: string; memberFirstName: string }
  | { kind: 'invalid-authorization-request' };

export async function describeConsent(
  query: AuthorizationQuery,
  memberId: string,
): Promise<ConsentDescription> {
  const clientName =
    query.client_id === undefined ? null : await findAssistantClientName(query.client_id);
  const memberFirstName = await findMemberFirstName(memberId);
  if (clientName === null || memberFirstName === null) {
    return { kind: 'invalid-authorization-request' };
  }
  return { kind: 'described', clientName, memberFirstName };
}

export type ConsentOutcome =
  | { kind: 'decided'; redirectTo: string }
  | { kind: 'invalid-authorization-request' };

export interface DecideConsentParams {
  readonly oauthQuery: string;
  readonly decision: ConsentDecision;
  readonly headers: Headers;
}

// @FollowsBlueprint service-clock-injected
export async function decideConsent(params: DecideConsentParams): Promise<ConsentOutcome> {
  addWideEventFields({ 'oauth.consent_decision': params.decision });
  const decided = await decideAssistantConsent({
    isAccepted: params.decision === 'allow',
    oauthQuery: params.oauthQuery,
    headers: params.headers,
  });
  if (decided.kind === 'refused') return { kind: 'invalid-authorization-request' };
  return decided;
}

export async function listAssistantGrants(
  memberId: string,
  now: Date,
): Promise<AssistantGrantSummary[]> {
  const rows = await listGrantsOfMember(memberId, now);
  addWideEventFields({ 'oauth.grants': rows.length });
  return rows.map((row) => summarizeAssistantGrant(row, now));
}

export type GrantRevocationOutcome = { kind: 'revoked' } | { kind: 'assistant-grant-not-found' };

export async function revokeAssistantGrant(
  memberId: string,
  grantId: string,
): Promise<GrantRevocationOutcome> {
  addWideEventFields({ 'oauth.grant_id': grantId });
  const deletedCount = await deleteGrantOfMember(memberId, grantId);
  if (deletedCount === 0) return { kind: 'assistant-grant-not-found' };
  recordProductEvent({ event: 'assistant_grant_revoked', via: 'account' });
  return { kind: 'revoked' };
}

// @FollowsBlueprint repository-owned-transaction
export async function deleteAssistantStateOfDeletedMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deleteAssistantStateOfMemberWithin(executor, memberId);
}

export type BearerVerdict =
  | { kind: 'authenticated'; memberId: string }
  | { kind: 'refused'; challenge: string };

async function recordGrantUse(token: string, now: Date): Promise<void> {
  const use = await findGrantUseOfAccessToken(hashTokenHex(token));
  if (use === null || !isLastUseStale(use.lastUsedAt, now)) return;
  try {
    await recordGrantUseAt(use.consentId, now);
  } catch (error) {
    if (!isConflictAbort(error)) throw error;
    addWideEventFields({ 'oauth.last_use_conflict_grant_id': use.consentId });
  }
}

// @FollowsBlueprint service-clock-injected
export async function authenticateAccessToken(
  authorization: string | undefined,
  now: Date,
): Promise<BearerVerdict> {
  const refused: BearerVerdict = {
    kind: 'refused',
    challenge: buildBearerChallenge(readAuthorizationServerIssuer()),
  };
  const token = readBearerToken(authorization);
  if (token === null) return refused;
  const memberId = await findMemberOfAccessToken(token, now);
  if (memberId === null) return refused;
  await recordGrantUse(token, now);
  return { kind: 'authenticated', memberId };
}
