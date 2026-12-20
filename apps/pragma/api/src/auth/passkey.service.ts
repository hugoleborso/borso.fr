import { isCopiedPasskey } from '@borso/shared/account-handling/copied-credential';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  finishPasskeyRegistrationCeremony,
  finishPasskeySignInCeremony,
  startPasskeyRegistrationCeremony,
  startPasskeySignInCeremony,
} from './account-handling.repository';
import { expectRefusal, type IssuedSession, issueSessionAnswer } from './credentials.service';
import {
  deletePasskey,
  findCredentialByMemberId,
  findPasskeyByCredentialId,
  listPasskeysForMember,
  type PasskeyRow,
  updatePasskeyLabel,
} from './credentials.repository';
import { readCredentialIdOfResponse } from './passkey.core';

const PASSKEY_SIGN_IN_METHOD = 'passkey';

export interface PasskeySummary {
  readonly id: string;
  readonly label: string;
  readonly createdAt: string;
}

function summarisePasskey(passkey: PasskeyRow): PasskeySummary {
  return {
    id: passkey.id,
    label: passkey.label,
    createdAt: passkey.createdAt?.toISOString() ?? '',
  };
}

export async function listPasskeys(memberId: string): Promise<PasskeySummary[]> {
  const passkeys = await listPasskeysForMember(memberId);
  return passkeys.map(summarisePasskey);
}

export interface StartedCeremony {
  readonly options: Record<string, unknown>;
  readonly setCookies: readonly string[];
}

export type RegistrationOptionsOutcome =
  | ({ kind: 'ok' } & StartedCeremony)
  | { kind: 'unknown-member' };

// @FollowsBlueprint service-orchestration
export async function startPasskeyRegistration(
  memberId: string,
  headers: Headers,
): Promise<RegistrationOptionsOutcome> {
  const credential = await findCredentialByMemberId(memberId);
  if (credential === null) return { kind: 'unknown-member' };
  const started = await startPasskeyRegistrationCeremony({
    username: credential.username,
    headers,
  });
  if (started.kind === 'refused') return { kind: 'unknown-member' };
  return { kind: 'ok', options: started.options, setCookies: started.setCookies };
}

export type RegistrationOutcome =
  | { kind: 'ok'; passkey: PasskeySummary }
  | { kind: 'verification-failed' };

export async function finishPasskeyRegistration(params: {
  readonly label: string;
  readonly response: unknown;
  readonly now: Date;
  readonly headers: Headers;
}): Promise<RegistrationOutcome> {
  const registered = await finishPasskeyRegistrationCeremony(params);
  const isRefused = registered.kind === 'refused';
  if (isRefused) {
    expectRefusal(registered);
    return { kind: 'verification-failed' };
  }
  return {
    kind: 'ok',
    passkey: { id: registered.id, label: params.label, createdAt: params.now.toISOString() },
  };
}

export async function startPasskeyAuthentication(headers: Headers): Promise<StartedCeremony> {
  const started = await startPasskeySignInCeremony(headers);
  return { options: started.options, setCookies: started.setCookies };
}

export type PasskeyLoginOutcome =
  | { kind: 'ok'; session: IssuedSession; memberId: string }
  | { kind: 'verification-failed' };

async function recordPasskeySignInFailure(response: unknown): Promise<void> {
  const credentialId = readCredentialIdOfResponse(response);
  const passkey = credentialId === null ? null : await findPasskeyByCredentialId(credentialId);
  addWideEventFields({
    'account.sign_in_failed': PASSKEY_SIGN_IN_METHOD,
    'account.credential_copied': passkey !== null && isCopiedPasskey(passkey),
  });
}

export async function finishPasskeyAuthentication(params: {
  readonly response: unknown;
  readonly now: Date;
  readonly headers: Headers;
}): Promise<PasskeyLoginOutcome> {
  const signedIn = await finishPasskeySignInCeremony(params);
  const isRefused = signedIn.kind === 'refused';
  if (isRefused) {
    expectRefusal(signedIn);
    await recordPasskeySignInFailure(params.response);
    return { kind: 'verification-failed' };
  }
  return {
    kind: 'ok',
    session: issueSessionAnswer(signedIn.setCookies, params.now),
    memberId: signedIn.userId,
  };
}

export async function removePasskey(memberId: string, passkeyId: string) {
  return selectDeletionOutcome(await deletePasskey(memberId, passkeyId));
}

export async function renamePasskey(
  memberId: string,
  passkeyId: string,
  label: string,
): Promise<PasskeySummary | null> {
  const renamed = await updatePasskeyLabel(memberId, passkeyId, label);
  return renamed === null ? null : summarisePasskey(renamed);
}
