import type { Context, MiddlewareHandler } from 'hono';
import { readClientAddress } from '@borso/shared/http/client-address';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { type AttemptBudget, SIGN_IN_BUDGET, SIGN_UP_BUDGET } from './account-attempt.core';
import { findSignedInMemberId, spendAccountAttempt } from './accounts.service';

const MEMBER_ID_KEY = 'memberId';
const SET_COOKIE_HEADER = 'set-cookie';

export function findMemberId(context: Context): string | null {
  const memberId: unknown = context.get(MEMBER_ID_KEY);
  return typeof memberId === 'string' ? memberId : null;
}

export function getMemberId(context: Context): string {
  const memberId = findMemberId(context);
  if (memberId === null) throw new CompetitionRefusalError('session-required');
  return memberId;
}

export const readOptionalSession: MiddlewareHandler = async (context, next) => {
  const memberId = await findSignedInMemberId(context.req.raw.headers);
  context.set(MEMBER_ID_KEY, memberId);
  if (memberId !== null) addWideEventFields({ 'member.id': memberId });
  await next();
};

// @FollowsBlueprint middleware-session-gate
export const requireMember: MiddlewareHandler = async (context, next) => {
  await readOptionalSession(context, async () => {
    getMemberId(context);
    await next();
  });
};

export function writeCookies(context: Context, cookies: readonly string[]): void {
  for (const cookie of cookies) context.header(SET_COOKIE_HEADER, cookie, { append: true });
}

function limitAttempts(budget: AttemptBudget): MiddlewareHandler {
  return async (context, next) => {
    await spendAccountAttempt(budget, readClientAddress(context), new Date());
    await next();
  };
}

export const limitSignIns = limitAttempts(SIGN_IN_BUDGET);
export const limitSignUps = limitAttempts(SIGN_UP_BUDGET);
