import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { readAccountHandlingErrorCode } from '@borso/shared/account-handling/account-handling-error';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import { getMember, type MemberView } from '../members/members.service';
import {
  type AttemptBudget,
  buildAttemptBucketKey,
  deriveWindowFloor,
  isOverBudget,
} from './account-attempt.core';
import {
  endSession,
  findSessionMemberId,
  hashNewPassword,
  type OpenedSession,
  SESSION_COOKIE_NAME,
  signInWithPseudo,
  signUpWithPseudo,
} from './account-handling.adapter';
import { selectAccountRefusal } from './account-refusal.core';
import { countAccountAttempt, didReplacePassword } from './accounts.repository';
import type { SignInInput, SignUpInput } from './accounts.schema';
import { hasCookieNamed } from './session-cookie.core';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';
export { answerOAuthRequest, decideAssistantConsent } from './account-handling.adapter';

const COOKIE_HEADER = 'cookie';

export interface SignedIn {
  readonly member: MemberView;
  readonly cookies: readonly string[];
}

async function answeringRefusals<Answer>(work: () => Promise<Answer>): Promise<Answer> {
  try {
    return await work();
  } catch (error) {
    const refusal = selectAccountRefusal(readAccountHandlingErrorCode(error));
    throw refusal === null ? error : new CompetitionRefusalError(refusal);
  }
}

async function describeSignedIn(session: OpenedSession): Promise<SignedIn> {
  addWideEventFields({ 'member.id': session.memberId });
  return { member: await getMember(session.memberId), cookies: session.cookies };
}

// @FollowsBlueprint service-orchestration
export async function signUp(input: SignUpInput, requestHeaders: Headers): Promise<SignedIn> {
  const session = await answeringRefusals(
    async () => await signUpWithPseudo(input, requestHeaders),
  );
  recordProductEvent({ event: 'member_signed_up' });
  return await describeSignedIn(session);
}

export async function signIn(input: SignInInput, requestHeaders: Headers): Promise<SignedIn> {
  return await describeSignedIn(
    await answeringRefusals(async () => await signInWithPseudo(input, requestHeaders)),
  );
}

export async function signOut(requestHeaders: Headers): Promise<readonly string[]> {
  return await endSession(requestHeaders);
}

export async function findSignedInMemberId(requestHeaders: Headers): Promise<string | null> {
  if (!hasCookieNamed(requestHeaders.get(COOKIE_HEADER), SESSION_COOKIE_NAME)) return null;
  return await findSessionMemberId(requestHeaders);
}

export async function spendAccountAttempt(
  budget: AttemptBudget,
  clientAddress: string,
  now: Date,
): Promise<void> {
  const attemptsInWindow = await countAccountAttempt(
    buildAttemptBucketKey(budget, clientAddress),
    now,
    deriveWindowFloor(now, budget),
  );
  addWideEventFields({
    'account_attempt.scope': budget.scope,
    'account_attempt.count': attemptsInWindow,
  });
  if (isOverBudget(attemptsInWindow, budget)) {
    throw new CompetitionRefusalError('too-many-attempts');
  }
}

export async function replacePassword(
  memberId: string,
  password: string,
  now: Date,
): Promise<void> {
  const isReplaced = await didReplacePassword(memberId, await hashNewPassword(password), now);
  if (!isReplaced) throw new Error('the member has no password to replace');
}
