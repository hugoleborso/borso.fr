/**
 * @DependsOnExternal webauthn
 */

import { randomUUID } from 'node:crypto';
import {
  type AccountHandling,
  type AccountHandlingOptions,
  buildPasskeyPlugin,
  createAccountHandling,
  type PasskeyPlugin,
} from '@borso/shared/account-handling/account-handling';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { buildLoginIdentifier } from '@borso/shared/account-handling/login-identifier';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { createRegistrationContext } from './registration-context.adapter';
import type { PlayerColor, PlayerIcon } from '@domain/player-mark.core';
import { readRelyingParty } from './accounts.environment';
import { deleteMember, insertMember, lendAccountHandlingDatabase } from './accounts.repository';
import { authUserTable } from './accounts.schema';
import { type AuthenticationResponse, requireDiscoverableCredential } from './passkey.core';
import { dropCookie, hasCookie, SESSION_COOKIE_NAME } from './session-cookie.utils';

const SESSION_LIFETIME_DAYS = 30;
const SECONDS_PER_DAY = 86_400;
const COOKIE_HEADER = 'cookie';

export interface MemberMark {
  readonly name: string;
  readonly icon: PlayerIcon;
  readonly color: PlayerColor;
}

export interface CeremonyAnswer<Body> {
  readonly body: Body;
  readonly cookies: readonly string[];
}

export interface SignedInMember {
  readonly memberId: string;
}

type SkullKingAccountHandling = AccountHandling<[PasskeyPlugin]>;

const memberRegistration = createRegistrationContext<MemberMark>();

let loadInstance: (() => Promise<SkullKingAccountHandling>) | null = null;

function resolveNewMember(input: { readonly context?: string | null }) {
  return { id: randomUUID(), name: input.context ?? '' };
}

async function storeNewMember(input: { readonly user: { readonly id: string } }) {
  const mark = memberRegistration.getInput();
  await insertMember({
    account: { id: input.user.id, ...mark, createdAt: new Date() },
    username: buildLoginIdentifier(mark.name, input.user.id),
  });
  memberRegistration.recordCreatedUserId(input.user.id);
  return { userId: input.user.id };
}

function buildSettings(): AccountHandlingOptions<[PasskeyPlugin]> {
  const relyingParty = readRelyingParty();
  return {
    appName: relyingParty.name,
    baseUrl: relyingParty.origin,
    trustedOrigins: [relyingParty.origin],
    database: lendAccountHandlingDatabase(),
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'username',
    recordFailure: addWideEventFields,
    session: {
      cookieName: SESSION_COOKIE_NAME,
      lifetimeSeconds: SESSION_LIFETIME_DAYS * SECONDS_PER_DAY,
      sameSite: 'none',
      secure: true,
    },
    plugins: [
      buildPasskeyPlugin({
        relyingPartyId: relyingParty.id,
        origins: [relyingParty.origin],
        userVerification: 'preferred',
        registration: {
          kind: 'resolved',
          resolveUser: resolveNewMember,
          afterVerification: storeNewMember,
        },
      }),
    ],
  };
}

async function loadAccountHandling(): Promise<SkullKingAccountHandling> {
  loadInstance ??= createAccountHandling(buildSettings());
  return await loadInstance();
}

function withoutSessionCookie(requestHeaders: Headers): Headers {
  const headers = new Headers(requestHeaders);
  headers.set(COOKIE_HEADER, dropCookie(requestHeaders.get(COOKIE_HEADER), SESSION_COOKIE_NAME));
  return headers;
}

async function undoUnfinishedMember(failure: unknown): Promise<never> {
  const createdMemberId = memberRegistration.findCreatedUserId();
  if (createdMemberId === null) throw failure;
  await deleteMember(createdMemberId);
  throw new Error('the first passkey of a new member could not be stored', { cause: failure });
}

// @FollowsBlueprint adapter-external-service
export async function startPasskeyRegistration(
  name: string,
): Promise<CeremonyAnswer<Record<string, unknown>>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.generatePasskeyRegistrationOptions({
    query: { name, context: name },
    returnHeaders: true,
  });
  return {
    body: { ...requireDiscoverableCredential(answer.response) },
    cookies: answer.headers.getSetCookie(),
  };
}

export async function finishPasskeyRegistration(
  mark: MemberMark,
  response: unknown,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInMember>> {
  const accountHandling = await loadAccountHandling();
  return await memberRegistration.run(mark, async () => {
    try {
      const answer = await accountHandling.api.verifyPasskeyRegistration({
        body: { response, createSession: true },
        headers: withoutSessionCookie(requestHeaders),
        returnHeaders: true,
      });
      return {
        body: { memberId: answer.response.userId },
        cookies: answer.headers.getSetCookie(),
      };
    } catch (error) {
      return await undoUnfinishedMember(error);
    }
  });
}

export async function startPasskeySignIn(): Promise<CeremonyAnswer<Record<string, unknown>>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.generatePasskeyAuthenticationOptions({
    returnHeaders: true,
  });
  return { body: { ...answer.response }, cookies: answer.headers.getSetCookie() };
}

export async function finishPasskeySignIn(
  response: AuthenticationResponse,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInMember>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.verifyPasskeyAuthentication({
    body: { response },
    headers: requestHeaders,
    returnHeaders: true,
  });
  return { body: { memberId: answer.response.user.id }, cookies: answer.headers.getSetCookie() };
}

export async function readSessionMemberId(requestHeaders: Headers): Promise<string | null> {
  if (!hasCookie(requestHeaders.get(COOKIE_HEADER), SESSION_COOKIE_NAME)) return null;
  const accountHandling = await loadAccountHandling();
  const session = await accountHandling.api.getSession({ headers: requestHeaders });
  return session?.user.id ?? null;
}

export async function endSession(requestHeaders: Headers): Promise<readonly string[]> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.signOut({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return answer.headers.getSetCookie();
}
