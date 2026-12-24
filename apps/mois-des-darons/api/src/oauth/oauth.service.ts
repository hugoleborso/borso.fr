import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { readOAuthRefusalCode } from '@borso/shared/account-handling/account-handling-error';
import { answerOAuthRequest, decideAssistantConsent } from '../accounts/accounts.service';
import { readAccountOrigins } from '../accounts/accounts.environment';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { getMember } from '../members/members.service';
import {
  acknowledgeRevocation,
  type AssistantGrantView,
  buildProtocolRefusal,
  describeAuthorizationServer,
  describeProtectedResource,
  judgeClientRegistration,
  PROTECTED_RESOURCE_NAME,
  projectAssistantGrant,
  selectProtectedResource,
  withConsentPrompt,
  withoutErrorPage,
} from './oauth.core';
import {
  didDeleteGrant,
  ensureProtectedResource,
  findAssistantName,
  findMemberIdOfAccessToken,
  listLiveGrants,
} from './oauth.repository';
import type { ClientRegistration, ConsentDecisionInput } from './oauth.schema';
import { buildBearerChallenge, readBearerToken } from './token.core';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

const JSON_CONTENT_TYPE = 'application/json';
const FORM_CONTENT_TYPE = 'application/x-www-form-urlencoded';

type FormFields = Readonly<Record<string, string | undefined>>;

export interface ConsentDescription {
  readonly clientName: string;
  readonly pseudo: string;
}

export function describeAuthorizationServerMetadata() {
  return describeAuthorizationServer(readAccountOrigins().issuer);
}

export function describeProtectedResourceMetadata() {
  return describeProtectedResource(readAccountOrigins().issuer);
}

function buildForwardedRequest(original: Request, contentType: string, body: string): Request {
  const headers = new Headers(original.headers);
  headers.set('content-type', contentType);
  headers.delete('content-length');
  return new Request(original.url, { method: 'POST', headers, body });
}

function toFormBody(form: FormFields): string {
  const body = new URLSearchParams();
  for (const [name, value] of Object.entries(form)) {
    if (value !== undefined) body.set(name, value);
  }
  return body.toString();
}

// @FollowsBlueprint service-orchestration
export async function answerAuthorization(request: Request): Promise<Response> {
  const { issuer } = readAccountOrigins();
  await ensureProtectedResource(
    { identifier: selectProtectedResource(issuer), name: PROTECTED_RESOURCE_NAME },
    new Date(),
  );
  const response = await answerOAuthRequest(
    new Request(withConsentPrompt(request.url), { headers: request.headers }),
  );
  return withoutErrorPage(response, issuer);
}

export async function registerAssistant(
  request: Request,
  registration: ClientRegistration,
): Promise<Response> {
  const verdict = judgeClientRegistration(registration);
  addWideEventFields({ 'assistant.registration_verdict': verdict.kind });
  if (verdict.kind === 'invalid-redirect-uri') return buildProtocolRefusal('invalid_redirect_uri');
  return await answerOAuthRequest(
    buildForwardedRequest(request, JSON_CONTENT_TYPE, JSON.stringify(verdict.registration)),
  );
}

export async function answerForm(request: Request, form: FormFields): Promise<Response> {
  return await answerOAuthRequest(
    buildForwardedRequest(request, FORM_CONTENT_TYPE, toFormBody(form)),
  );
}

export async function answerRevocation(request: Request, form: FormFields): Promise<Response> {
  return acknowledgeRevocation(await answerForm(request, form));
}

export async function describeConsent(
  clientId: string,
  memberId: string,
): Promise<ConsentDescription> {
  const [clientName, member] = await Promise.all([
    findAssistantName(clientId),
    getMember(memberId),
  ]);
  addWideEventFields({ 'assistant.is_known': clientName !== null });
  if (clientName === null) throw new CompetitionRefusalError('authorization-request-invalid');
  return { clientName, pseudo: member.pseudo };
}

export async function decideConsent(
  { decision, oauthQuery }: ConsentDecisionInput,
  requestHeaders: Headers,
): Promise<string> {
  addWideEventFields({ 'assistant.consent': decision });
  try {
    return await decideAssistantConsent(
      { isAccepted: decision === 'allow', oauthQuery },
      requestHeaders,
    );
  } catch (error) {
    if (readOAuthRefusalCode(error) === null) throw error;
    throw new CompetitionRefusalError('authorization-request-invalid');
  }
}

export async function listAssistantGrants(
  memberId: string,
  now: Date,
): Promise<readonly AssistantGrantView[]> {
  const grants = await listLiveGrants(memberId, now);
  addWideEventFields({ 'assistant.grants_listed': grants.length });
  return grants.map(projectAssistantGrant);
}

export async function disconnectAssistant(memberId: string, grantId: string): Promise<void> {
  addWideEventFields({ 'assistant.grant_id': grantId });
  const isDeleted = await didDeleteGrant(memberId, grantId);
  if (!isDeleted) throw new CompetitionRefusalError('assistant-grant-not-found');
}

export async function findBearerMemberId(
  authorization: string | undefined,
  now: Date,
): Promise<string | null> {
  const token = readBearerToken(authorization);
  return token === null ? null : await findMemberIdOfAccessToken(hashTokenHex(token), now);
}

export function describeBearerChallenge(): string {
  return buildBearerChallenge(readAccountOrigins().issuer);
}
