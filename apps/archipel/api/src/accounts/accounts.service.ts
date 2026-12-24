import { readAccountHandlingErrorCode } from '@borso/shared/account-handling/account-handling-error';
import type { PlayerColour } from '@domain/game-settings.types';
import { GameError } from '../helpers/errors/game-error.types';
import { readAuthenticationResponse } from './account-answer.core';
import {
  type AttemptBudget,
  isOverBudget,
  readAttemptBucketKey,
  readWindowFloor,
} from './account-attempt.core';
import {
  askPasswordReset,
  type CeremonyAnswer,
  endSession,
  finishPasskeyRegistration,
  finishPasskeySignIn,
  GUEST_EMAIL_DOMAIN,
  type PasswordSignUp,
  readSessionPlayerId,
  resetPassword,
  SESSION_COOKIE_NAME,
  type SignedInPlayer,
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
  startGuestSession,
  startPasskeyRegistration,
  startPasskeySignIn,
} from './account-handling.adapter';
import { isAccountNotWritten, selectAccountRefusal } from './account-refusal.core';
import { readGoogleClientId } from './accounts.environment';
import {
  changeProfile,
  countAccountAttempt,
  countPasskeys,
  findPlayer,
  keepPlayer,
  listAccountProviders,
} from './accounts.repository';
import type {
  PasswordResetInput,
  PasswordSignInInput,
  ProfileChangeInput,
  SignUpInput,
} from './accounts.schema';
import { describePlayer, type PlayerView } from './player-view.core';
import { addSetCookies } from './session-cookie.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';
export type { PlayerView } from './player-view.core';

const COOKIE_HEADER = 'cookie';
const GUEST_NICKNAME_UNSET = '';

export interface SignedIn {
  readonly player: PlayerView;
  readonly cookies: readonly string[];
}

export interface SessionPlayer {
  readonly playerId: string;
  readonly cookies: readonly string[];
}

export interface CeremonyStart {
  readonly options: Record<string, unknown>;
  readonly cookies: readonly string[];
}

export interface AccountConfig {
  readonly googleClientId: string | null;
}

function translateRefusal(error: unknown): unknown {
  const refusal = selectAccountRefusal(readAccountHandlingErrorCode(error));
  return refusal === null ? error : new GameError(refusal);
}

async function answeringRefusals<Answer>(work: () => Promise<Answer>): Promise<Answer> {
  try {
    return await work();
  } catch (error) {
    throw translateRefusal(error);
  }
}

function hasSessionCookie(requestHeaders: Headers): boolean {
  return (requestHeaders.get(COOKIE_HEADER) ?? '').includes(`${SESSION_COOKIE_NAME}=`);
}

function withCookies(requestHeaders: Headers, cookies: readonly string[]): Headers {
  const headers = new Headers(requestHeaders);
  headers.set(COOKIE_HEADER, addSetCookies(requestHeaders.get(COOKIE_HEADER), cookies));
  return headers;
}

async function readPlayerOrRefuse(playerId: string): Promise<PlayerView> {
  const [player, providers, passkeyCount] = await Promise.all([
    findPlayer(playerId),
    listAccountProviders(playerId),
    countPasskeys(playerId),
  ]);
  if (player === null) throw new GameError('session-required');
  return describePlayer(player, { providers, passkeyCount }, GUEST_EMAIL_DOMAIN);
}

async function toSignedIn(answer: CeremonyAnswer<{ playerId: string }>): Promise<SignedIn> {
  addWideEventFields({ 'player.id': answer.body.playerId });
  return { player: await readPlayerOrRefuse(answer.body.playerId), cookies: answer.cookies };
}

// @FollowsBlueprint service-orchestration
export async function readSessionPlayer(requestHeaders: Headers): Promise<string | null> {
  if (!hasSessionCookie(requestHeaders)) return null;
  return await readSessionPlayerId(requestHeaders);
}

export async function spendAccountAttempt(
  budget: AttemptBudget,
  clientAddress: string,
  now: Date,
): Promise<void> {
  const bucket = await countAccountAttempt(
    readAttemptBucketKey(budget, clientAddress),
    now,
    readWindowFloor(now, budget),
  );
  addWideEventFields({ 'account.attempts': bucket.count });
  if (isOverBudget(bucket.count, budget)) throw new GameError('too-many-attempts');
}

export function readAccountConfig(): AccountConfig {
  return { googleClientId: readGoogleClientId() };
}

export async function ensurePlayer(
  playerId: string | null,
  requestHeaders: Headers,
  nickname: string | null,
  now: Date,
): Promise<SessionPlayer> {
  if (playerId !== null) return { playerId, cookies: [] };
  const guest = await startGuestSession(requestHeaders);
  addWideEventFields({ 'player.id': guest.body.playerId, 'account.is_new_guest': true });
  await changeProfile(guest.body.playerId, { name: nickname ?? GUEST_NICKNAME_UNSET }, now);
  return { playerId: guest.body.playerId, cookies: guest.cookies };
}

export async function startGuest(
  playerId: string | null,
  requestHeaders: Headers,
  nickname: string | null,
  now: Date,
): Promise<SignedIn> {
  const session = await ensurePlayer(playerId, requestHeaders, nickname, now);
  return { player: await readPlayerOrRefuse(session.playerId), cookies: session.cookies };
}

async function signUpAskingAgainWhenNotWritten(
  account: PasswordSignUp,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInPlayer>> {
  try {
    return await signUpWithPassword(account, requestHeaders);
  } catch (error) {
    if (!isAccountNotWritten(readAccountHandlingErrorCode(error))) throw error;
    return await signUpWithPassword(account, requestHeaders);
  }
}

export async function signUp(input: SignUpInput, requestHeaders: Headers): Promise<SignedIn> {
  return await toSignedIn(
    await answeringRefusals(
      async () =>
        await signUpAskingAgainWhenNotWritten(
          { email: input.email, password: input.password, name: input.nickname },
          requestHeaders,
        ),
    ),
  );
}

export async function signInPassword(
  input: PasswordSignInInput,
  requestHeaders: Headers,
): Promise<SignedIn> {
  return await toSignedIn(
    await answeringRefusals(
      async () => await signInWithPassword(input.email, input.password, requestHeaders),
    ),
  );
}

export async function signInGoogle(idToken: string, requestHeaders: Headers): Promise<SignedIn> {
  if (readGoogleClientId() === null) throw new GameError('google-unavailable');
  return await toSignedIn(
    await answeringRefusals(async () => await signInWithGoogle(idToken, requestHeaders)),
  );
}

export async function startPasskeyCreation(
  playerId: string | null,
  requestHeaders: Headers,
  now: Date,
): Promise<CeremonyStart> {
  const session = await ensurePlayer(playerId, requestHeaders, null, now);
  const started = await startPasskeyRegistration(withCookies(requestHeaders, session.cookies));
  return { options: started.body, cookies: [...session.cookies, ...started.cookies] };
}

export async function finishPasskeyCreation(
  response: unknown,
  requestHeaders: Headers,
  now: Date,
): Promise<PlayerView> {
  const registered = await answeringRefusals(
    async () => await finishPasskeyRegistration(response, requestHeaders),
  );
  await keepPlayer(registered.playerId, now);
  return await readPlayerOrRefuse(registered.playerId);
}

export async function startPasskeyEntry(requestHeaders: Headers): Promise<CeremonyStart> {
  const started = await startPasskeySignIn(requestHeaders);
  return { options: started.body, cookies: started.cookies };
}

export async function finishPasskeyEntry(
  response: unknown,
  requestHeaders: Headers,
): Promise<SignedIn> {
  const assertion = readAuthenticationResponse(response);
  if (assertion === null) throw new GameError('passkey-refused');
  return await toSignedIn(
    await answeringRefusals(async () => await finishPasskeySignIn(assertion, requestHeaders)),
  );
}

export async function askForPasswordReset(email: string): Promise<void> {
  await askPasswordReset(email);
}

export async function chooseNewPassword(input: PasswordResetInput): Promise<void> {
  await answeringRefusals(async () => {
    await resetPassword(input.token, input.password);
  });
}

export async function signOut(requestHeaders: Headers): Promise<readonly string[]> {
  return await endSession(requestHeaders);
}

export async function readMe(playerId: string | null): Promise<PlayerView | null> {
  if (playerId === null) return null;
  const player = await findPlayer(playerId);
  return player === null ? null : await readPlayerOrRefuse(playerId);
}

export async function changeMe(
  playerId: string,
  change: ProfileChangeInput,
  now: Date,
): Promise<PlayerView> {
  await changeProfile(playerId, { name: change.nickname, colour: change.colour }, now);
  return await readPlayerOrRefuse(playerId);
}

export interface SeatHolder {
  readonly playerId: string;
  readonly colour: PlayerColour | null;
  readonly cookies: readonly string[];
}

export async function identifySeatHolder(
  playerId: string | null,
  requestHeaders: Headers,
  nickname: string,
  now: Date,
): Promise<SeatHolder> {
  const session = await ensurePlayer(playerId, requestHeaders, nickname, now);
  const player = await findPlayer(session.playerId);
  return { playerId: session.playerId, colour: player?.colour ?? null, cookies: session.cookies };
}
