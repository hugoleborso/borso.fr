import { readAccountHandlingErrorCode } from '@borso/shared/account-handling/account-handling-error';
import { answerOAuthRequest as answerBetterAuthOAuthRequest } from '@borso/shared/account-handling/oauth-request';
import { areSecretsEqual } from '../helpers/crypto/secret-comparison.utils';
import { TalosError, type TalosErrorCode } from '../helpers/errors/talos-error.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { readTalosSecret } from '../helpers/secrets/secrets.setup';
import { selectTalosErrorForAccountHandlingCode } from './account-handling-error.core';
import { getAccountHandling } from './account-handling.adapter';
import {
  decidePasskeyRemoval,
  decideRegistrationAccess,
  type PasskeyRemoval,
  type RegistrationAccess,
  withOwnerRegistrationDefaults,
} from './auth.core';
import {
  countPasskeys,
  deletePasskey,
  findPasskeyByCredentialId,
  incrementAttempt,
  listPasskeyIdsForUpdate,
  listPasskeys,
  runInAuthTransaction,
} from './auth.repository';
import { hashIp } from './ip-hash.utils';
import {
  describePasskeySignInFailure,
  readAuthenticationResponse,
  toRecord,
  withKnownTransports,
} from './passkey.core';
import {
  ATTEMPT_BUDGETS,
  type AttemptPurpose,
  isRateLimited,
  selectAttemptKey,
  windowFloorFor,
} from './rate-limit.utils';

export { readClientAddress } from '@borso/shared/http/client-address';

export interface AccountHandlingAnswer<Body> {
  readonly body: Body;
  readonly setCookies: readonly string[];
}

export interface RegisteredPasskey {
  readonly id: string;
  readonly createdAt: string;
}

export interface SessionStatus {
  readonly signedIn: boolean;
  readonly registered: boolean;
}

interface RegistrationRequest {
  readonly code?: string | undefined;
  readonly headers: Headers;
  readonly clientAddress: string;
  readonly now: Date;
}

function readSetCookies(headers: Headers): readonly string[] {
  return headers.getSetCookie();
}

async function refusingWithTalosErrors<Outcome>(call: () => Promise<Outcome>): Promise<Outcome> {
  try {
    return await call();
  } catch (error) {
    const talosError = selectTalosErrorForAccountHandlingCode(readAccountHandlingErrorCode(error));
    if (talosError === null) throw error;
    throw new TalosError(talosError);
  }
}

function readResponseRecord(response: unknown): Record<string, unknown> {
  const record = toRecord(response);
  if (record === null) throw new TalosError('passkey-verification-failed');
  return record;
}

export async function isSignedIn(headers: Headers): Promise<boolean> {
  const accountHandling = await getAccountHandling();
  const session = await accountHandling.api.getSession({ headers });
  return session !== null;
}

export async function isAttemptOverBudget(
  clientAddress: string,
  purpose: AttemptPurpose,
  now: Date,
): Promise<boolean> {
  const budget = ATTEMPT_BUDGETS[purpose];
  const attempt = await incrementAttempt(
    selectAttemptKey(hashIp(clientAddress), purpose),
    now,
    windowFloorFor(now, budget),
  );
  const bucket = { attempts: attempt.attempts, windowStartedAt: attempt.windowStartedAt.getTime() };
  return isRateLimited(bucket, budget);
}

export async function consumeAttempt(clientAddress: string, now: Date): Promise<void> {
  const isOverBudget = await isAttemptOverBudget(clientAddress, 'authentication', now);
  if (isOverBudget) throw new TalosError('rate-limited');
}

async function verifyBootstrapCode(request: RegistrationRequest): Promise<void> {
  await consumeAttempt(request.clientAddress, request.now);
  const expected = await readTalosSecret('bootstrap-code');
  if (expected === undefined) throw new TalosError('not-configured');
  if (!areSecretsEqual(request.code ?? '', expected)) {
    throw new TalosError('invalid-bootstrap-code');
  }
}

function refuseRegistration(): Promise<void> {
  throw new TalosError('registration-closed');
}

const REGISTRATION_GATES: Readonly<
  Record<RegistrationAccess, (request: RegistrationRequest) => Promise<void>>
> = {
  session: async () => {
    await Promise.resolve();
  },
  'bootstrap-code': verifyBootstrapCode,
  closed: refuseRegistration,
};

async function readRegistrationAccess(headers: Headers): Promise<RegistrationAccess> {
  const [passkeyCount, signedIn] = await Promise.all([countPasskeys(), isSignedIn(headers)]);
  return decideRegistrationAccess({ hasPasskey: passkeyCount > 0, isSignedIn: signedIn });
}

// @FollowsBlueprint service-orchestration
export async function readSessionStatus(headers: Headers): Promise<SessionStatus> {
  const [signedIn, passkeyCount] = await Promise.all([isSignedIn(headers), countPasskeys()]);
  return { signedIn, registered: passkeyCount > 0 };
}

export async function startRegistration(request: RegistrationRequest) {
  const access = await readRegistrationAccess(request.headers);
  await REGISTRATION_GATES[access](request);
  const accountHandling = await getAccountHandling();
  const { headers, response } = await accountHandling.api.generatePasskeyRegistrationOptions({
    headers: request.headers,
    query: {},
    returnHeaders: true,
  });
  return { body: withOwnerRegistrationDefaults(response), setCookies: readSetCookies(headers) };
}

export async function finishRegistration(params: {
  readonly response: unknown;
  readonly headers: Headers;
}): Promise<AccountHandlingAnswer<null>> {
  const response = withKnownTransports(readResponseRecord(params.response));
  const access = await readRegistrationAccess(params.headers);
  if (access === 'closed') throw new TalosError('registration-closed');
  const accountHandling = await getAccountHandling();
  const { headers } = await refusingWithTalosErrors(
    async () =>
      await accountHandling.api.verifyPasskeyRegistration({
        body: { response, createSession: true },
        headers: params.headers,
        returnHeaders: true,
      }),
  );
  return { body: null, setCookies: readSetCookies(headers) };
}

export async function startAuthentication(requestHeaders: Headers) {
  const accountHandling = await getAccountHandling();
  const { headers, response } = await accountHandling.api.generatePasskeyAuthenticationOptions({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return { body: response, setCookies: readSetCookies(headers) };
}

export async function finishAuthentication(params: {
  readonly response: unknown;
  readonly headers: Headers;
  readonly clientAddress: string;
  readonly now: Date;
}): Promise<AccountHandlingAnswer<null>> {
  await consumeAttempt(params.clientAddress, params.now);
  const response = readAuthenticationResponse(params.response);
  if (response === null) throw new TalosError('passkey-verification-failed');
  const accountHandling = await getAccountHandling();
  try {
    const { headers } = await refusingWithTalosErrors(
      async () =>
        await accountHandling.api.verifyPasskeyAuthentication({
          body: { response },
          headers: params.headers,
          returnHeaders: true,
        }),
    );
    return { body: null, setCookies: readSetCookies(headers) };
  } catch (error) {
    await recordPasskeySignInFailure(response.id);
    throw error;
  }
}

async function recordPasskeySignInFailure(credentialId: string): Promise<void> {
  const passkey = await findPasskeyByCredentialId(credentialId);
  addWideEventFields(describePasskeySignInFailure(passkey));
}

export async function endSession(requestHeaders: Headers): Promise<AccountHandlingAnswer<null>> {
  const accountHandling = await getAccountHandling();
  const { headers } = await accountHandling.api.signOut({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return { body: null, setCookies: readSetCookies(headers) };
}

export async function listRegisteredPasskeys(): Promise<RegisteredPasskey[]> {
  const passkeys = await listPasskeys();
  return passkeys.map((passkey) => ({
    id: passkey.id,
    createdAt: passkey.createdAt?.toISOString() ?? '',
  }));
}

const PASSKEY_REMOVAL_FAILURES = {
  'not-found': 'passkey-not-found',
  last: 'last-passkey',
} as const satisfies Record<Exclude<PasskeyRemoval, 'removable'>, TalosErrorCode>;

export async function removePasskey(id: string): Promise<void> {
  await runInAuthTransaction(async (executor) => {
    const passkeyIds = await listPasskeyIdsForUpdate(executor);
    const removal = decidePasskeyRemoval({
      passkeyCount: passkeyIds.length,
      isKnown: passkeyIds.includes(id),
    });
    if (removal !== 'removable') throw new TalosError(PASSKEY_REMOVAL_FAILURES[removal]);
    await deletePasskey(executor, id);
  });
}

export async function answerOAuthRequest(request: Request): Promise<Response> {
  const accountHandling = await getAccountHandling();
  return await answerBetterAuthOAuthRequest(accountHandling, request);
}
