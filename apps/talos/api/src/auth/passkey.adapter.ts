/**
 * @DependsOnExternal webauthn
 */

import {
  generateAuthenticationOptions,
  type PublicKeyCredentialRequestOptionsJSON,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type { AssertionPolicy } from './auth.core';
import type { RelyingParty } from './auth.environment';
import { isWebauthnResponse, parseStoredTransports } from './passkey.core';

type AuthenticationResponse = Parameters<typeof verifyAuthenticationResponse>[0]['response'];

export type AuthenticationOptions = PublicKeyCredentialRequestOptionsJSON;

export interface StoredPasskey {
  readonly credentialID: string;
  readonly publicKey: string;
  readonly counter: number;
  readonly transports: string | null;
}

export interface AuthenticationVerdict {
  readonly counter: number;
}

function isAuthenticationResponse(value: unknown): value is AuthenticationResponse {
  return isWebauthnResponse(value);
}

// @FollowsBlueprint adapter-external-service
export async function buildAuthenticationOptions(
  relyingParty: RelyingParty,
  policy: AssertionPolicy,
): Promise<AuthenticationOptions> {
  return await generateAuthenticationOptions({
    rpID: relyingParty.id,
    userVerification: policy.userVerification,
  });
}

export async function checkAuthentication(params: {
  readonly relyingParty: RelyingParty;
  readonly response: unknown;
  readonly challenge: string;
  readonly passkey: StoredPasskey;
  readonly policy: AssertionPolicy;
}): Promise<AuthenticationVerdict | null> {
  if (!isAuthenticationResponse(params.response)) return null;
  try {
    const verification = await verifyAuthenticationResponse({
      response: params.response,
      expectedChallenge: params.challenge,
      expectedOrigin: params.relyingParty.origins,
      expectedRPID: params.relyingParty.id,
      requireUserVerification: params.policy.requireUserVerification,
      credential: {
        id: params.passkey.credentialID,
        publicKey: new Uint8Array(Buffer.from(params.passkey.publicKey, 'base64')),
        counter: params.passkey.counter,
        transports: parseStoredTransports(params.passkey.transports),
      },
    });
    if (!verification.verified) return null;
    return { counter: verification.authenticationInfo.newCounter };
  } catch {
    return null;
  }
}
