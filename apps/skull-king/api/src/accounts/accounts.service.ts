import { readAccountHandlingErrorCode } from '@borso/shared/account-handling/account-handling-error';
import { isCopiedPasskey } from '@borso/shared/account-handling/copied-credential';
import type { PlayerColor, PlayerIcon } from '@domain/player-mark.core';
import type { Visit } from '../games/games.service';
import { listMyGames } from '../games/my-games.service';
import { GameError } from '../helpers/errors/game-error.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  type CeremonyAnswer,
  endSession,
  finishPasskeyRegistration,
  finishPasskeySignIn,
  readSessionMemberId,
  startPasskeyRegistration,
  startPasskeySignIn,
} from './account-handling.adapter';
import { describeSignInRefusal, selectPasskeyRefusal } from './account-handling-error.core';
import type { RegistrationInput } from './accounts.schema';
import { type AccountRow, findAccount, findPasskeyOrigin } from './accounts.repository';
import { type AuthenticationResponse, readAuthenticationResponse } from './passkey.core';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export interface AccountView {
  readonly id: string;
  readonly name: string;
  readonly icon: PlayerIcon;
  readonly color: PlayerColor;
}

export interface SignedIn {
  readonly account: AccountView;
  readonly cookies: readonly string[];
}

export interface CeremonyStart {
  readonly options: Record<string, unknown>;
  readonly cookies: readonly string[];
}

function describeAccount(account: AccountRow): AccountView {
  return { id: account.id, name: account.name, icon: account.icon, color: account.color };
}

function toCeremonyStart(answer: CeremonyAnswer<Record<string, unknown>>): CeremonyStart {
  return { options: answer.body, cookies: answer.cookies };
}

function translateRefusal(error: unknown): unknown {
  const refusal = selectPasskeyRefusal(readAccountHandlingErrorCode(error));
  return refusal === null ? error : new GameError(refusal);
}

async function answeringRefusals<Answer>(pending: Promise<Answer>): Promise<Answer> {
  try {
    return await pending;
  } catch (error) {
    throw translateRefusal(error);
  }
}

async function recordSignInRefusal(response: AuthenticationResponse): Promise<void> {
  const passkey = await findPasskeyOrigin(response.id);
  addWideEventFields(describeSignInRefusal(passkey !== null && isCopiedPasskey(passkey)));
}

// @FollowsBlueprint service-orchestration
export async function startRegistration(name: string): Promise<CeremonyStart> {
  return toCeremonyStart(await startPasskeyRegistration(name));
}

export async function finishRegistration(
  input: RegistrationInput,
  requestHeaders: Headers,
): Promise<SignedIn> {
  const mark = { name: input.name, icon: input.icon, color: input.color };
  const answer = await answeringRefusals(
    finishPasskeyRegistration(mark, input.response, requestHeaders),
  );
  addWideEventFields({ 'account.id': answer.body.memberId, 'account.is_new': true });
  return { account: { id: answer.body.memberId, ...mark }, cookies: answer.cookies };
}

export async function startSignIn(): Promise<CeremonyStart> {
  return toCeremonyStart(await startPasskeySignIn());
}

export async function finishSignIn(response: unknown, requestHeaders: Headers): Promise<SignedIn> {
  const assertion = readAuthenticationResponse(response);
  if (assertion === null) throw new GameError('passkey-not-verified');
  const answer = await answeringRefusals(
    finishPasskeySignIn(assertion, requestHeaders).catch(async (error: unknown) => {
      await recordSignInRefusal(assertion);
      throw error;
    }),
  );
  addWideEventFields({ 'account.id': answer.body.memberId });
  const account = await findAccount(answer.body.memberId);
  if (account === null) throw new GameError('passkey-not-verified');
  return { account: describeAccount(account), cookies: answer.cookies };
}

export async function signOut(requestHeaders: Headers): Promise<readonly string[]> {
  return await endSession(requestHeaders);
}

export async function readSessionAccount(requestHeaders: Headers): Promise<string | null> {
  return await readSessionMemberId(requestHeaders);
}

export async function readMe(accountId: string | null): Promise<AccountView | null> {
  if (accountId === null) return null;
  const account = await findAccount(accountId);
  return account === null ? null : describeAccount(account);
}

export async function readMyGames(visit: Visit) {
  if (visit.accountId === null) throw new GameError('session-required');
  return await listMyGames(visit.accountId);
}
