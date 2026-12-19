import { randomUUID } from 'node:crypto';
import { readOAuthRefusalCode } from '@borso/shared/account-handling/account-handling-error';
import { TalosError } from '../helpers/errors/talos-error.types';
import { selectTalosErrorForOAuthRefusal } from './account-handling-error.core';
import { getAccountHandling } from './account-handling.adapter';
import { CONSENT_ASSERTION_POLICY, SESSION_COOKIE_NAME, TALOS_OWNER_USER_ID } from './auth.core';
import { readRelyingParty } from './auth.environment';
import {
  deleteExpiredVerifications,
  findPasskeyByCredentialId,
  insertVerification,
  takeVerification,
  updatePasskeyCounter,
} from './auth.repository';
import { consumeAttempt } from './auth.service';
import {
  type AuthenticationOptions,
  buildAuthenticationOptions,
  checkAuthentication,
} from './passkey.adapter';
import {
  isChallengeUsable,
  readChallengeFromResponse,
  readCredentialIdFromResponse,
  selectConsentChallengeIdentifier,
} from './passkey.core';
import { buildSessionCookieHeader } from './session-token.utils';

const CHALLENGE_LIFETIME_MINUTES = 5;
const CHALLENGE_LIFETIME_MS = CHALLENGE_LIFETIME_MINUTES * 60 * 1000;
const IS_CONSENT_SESSION_SHORT_LIVED = true;

// @FollowsBlueprint service-orchestration
export async function startConsentAssertion(now: Date): Promise<AuthenticationOptions> {
  const options = await buildAuthenticationOptions(readRelyingParty(), CONSENT_ASSERTION_POLICY);
  await deleteExpiredVerifications(now);
  await insertVerification({
    id: randomUUID(),
    identifier: selectConsentChallengeIdentifier(options.challenge),
    value: options.challenge,
    expiresAt: new Date(now.getTime() + CHALLENGE_LIFETIME_MS),
    createdAt: now,
    updatedAt: now,
  });
  return options;
}

async function takeConsentChallenge(response: unknown, now: Date): Promise<string> {
  const challenge = readChallengeFromResponse(response);
  if (challenge === null) throw new TalosError('passkey-verification-failed');
  const stored = await takeVerification(selectConsentChallengeIdentifier(challenge));
  if (!isChallengeUsable(stored, now.getTime())) {
    throw new TalosError('passkey-verification-failed');
  }
  return challenge;
}

export interface ConsentAssertion {
  readonly response: unknown;
  readonly clientAddress: string;
  readonly now: Date;
}

export async function verifyConsentAssertion(assertion: ConsentAssertion): Promise<void> {
  await consumeAttempt(assertion.clientAddress, assertion.now);
  const challenge = await takeConsentChallenge(assertion.response, assertion.now);
  const credentialId = readCredentialIdFromResponse(assertion.response) ?? '';
  const passkey = await findPasskeyByCredentialId(credentialId);
  if (passkey === null) throw new TalosError('passkey-verification-failed');
  const verdict = await checkAuthentication({
    relyingParty: readRelyingParty(),
    response: assertion.response,
    challenge,
    passkey,
    policy: CONSENT_ASSERTION_POLICY,
  });
  if (verdict === null) throw new TalosError('passkey-verification-failed');
  await updatePasskeyCounter(credentialId, verdict.counter);
}

export async function consentAsOwner(oauthQuery: string): Promise<string> {
  const accountHandling = await getAccountHandling();
  const context = await accountHandling.$context;
  const session = await context.internalAdapter.createSession(
    TALOS_OWNER_USER_ID,
    IS_CONSENT_SESSION_SHORT_LIVED,
  );
  const cookie = buildSessionCookieHeader(SESSION_COOKIE_NAME, session.token, context.secret);
  try {
    const consent = await accountHandling.api.oauth2Consent({
      body: { accept: true, oauth_query: oauthQuery },
      headers: new Headers({ cookie }),
    });
    return consent.url;
  } catch (error) {
    const talosError = selectTalosErrorForOAuthRefusal(readOAuthRefusalCode(error));
    if (talosError === null) throw error;
    throw new TalosError(talosError);
  }
}
