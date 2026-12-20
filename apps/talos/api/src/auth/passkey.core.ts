import type {
  AuthenticationExtensionsClientOutputs,
  AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { isCopiedPasskey } from '@borso/shared/account-handling/copied-credential';
import { z } from 'zod';
import { parseJsonOrNull } from '../helpers/json/json.core';

const recordSchema = z.record(z.string(), z.unknown());

const CONSENT_CHALLENGE_PREFIX = 'talos-consent:';
const STORED_TRANSPORT_SEPARATOR = ',';

export function toRecord(value: unknown): Record<string, unknown> | null {
  const record = recordSchema.safeParse(value);
  return record.success ? record.data : null;
}

function readStringProperty(value: unknown, key: string): string | null {
  const record = toRecord(value);
  if (record === null) return null;
  const found = record[key];
  return typeof found === 'string' && found.length > 0 ? found : null;
}

function decodeClientDataChallenge(clientDataJson: string): string | null {
  const decoded = parseJsonOrNull(Buffer.from(clientDataJson, 'base64url').toString('utf8'));
  return readStringProperty(decoded, 'challenge');
}

// @FollowsBlueprint core-parse-untrusted
export function readChallengeFromResponse(value: unknown): string | null {
  const direct = readStringProperty(value, 'challenge');
  if (direct !== null) return direct;
  const record = toRecord(value);
  if (record === null) return null;
  const clientDataJson = readStringProperty(record.response, 'clientDataJSON');
  if (clientDataJson === null) return null;
  return decodeClientDataChallenge(clientDataJson);
}

export function readCredentialIdFromResponse(value: unknown): string | null {
  return readStringProperty(value, 'id');
}

const KNOWN_TRANSPORTS = [
  'ble',
  'cable',
  'hybrid',
  'internal',
  'nfc',
  'smart-card',
  'usb',
] as const;

export type KnownTransport = (typeof KNOWN_TRANSPORTS)[number];

function isKnownTransport(value: unknown): value is KnownTransport {
  return KNOWN_TRANSPORTS.some((transport) => transport === value);
}

export function parseStoredTransports(stored: string | null): KnownTransport[] {
  return stored?.split(STORED_TRANSPORT_SEPARATOR).filter(isKnownTransport) ?? [];
}

export function isWebauthnResponse(value: unknown): value is { id: string; rawId: string } {
  return readStringProperty(value, 'id') !== null && readStringProperty(value, 'rawId') !== null;
}

export interface StoredChallenge {
  readonly expiresAt: Date;
}

export function isChallengeUsable(stored: StoredChallenge | null, nowMillis: number): boolean {
  return stored !== null && stored.expiresAt.getTime() > nowMillis;
}

export function selectConsentChallengeIdentifier(challenge: string): string {
  return `${CONSENT_CHALLENGE_PREFIX}${challenge}`;
}

const transportsSchema = z.object({ response: z.object({ transports: z.array(z.unknown()) }) });

export function readTransportsFromResponse(value: unknown): KnownTransport[] {
  const withTransports = transportsSchema.safeParse(value);
  return withTransports.success
    ? withTransports.data.response.transports.filter(isKnownTransport)
    : [];
}

export function withKnownTransports(response: Record<string, unknown>): Record<string, unknown> {
  const inner = toRecord(response.response);
  if (inner === null) return response;
  return { ...response, response: { ...inner, transports: readTransportsFromResponse(response) } };
}

const authenticationResponseSchema = z.object({
  id: z.string().min(1),
  rawId: z.string().min(1),
  type: z.literal('public-key'),
  response: z.object({
    clientDataJSON: z.string(),
    authenticatorData: z.string(),
    signature: z.string(),
    userHandle: z.string().optional(),
  }),
  clientExtensionResults: z.custom<AuthenticationExtensionsClientOutputs>(
    (value) => toRecord(value) !== null,
  ),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).optional(),
});

export function readAuthenticationResponse(value: unknown): AuthenticationResponseJSON | null {
  const authentication = authenticationResponseSchema.safeParse(value);
  return authentication.success ? authentication.data : null;
}

const SIGN_IN_FAILED_FIELD = 'account.sign_in_failed';
const CREDENTIAL_COPIED_FIELD = 'account.credential_copied';
const PASSKEY_METHOD = 'passkey';

export function describePasskeySignInFailure(passkey: { readonly aaguid: string | null } | null) {
  return {
    [SIGN_IN_FAILED_FIELD]: PASSKEY_METHOD,
    [CREDENTIAL_COPIED_FIELD]: passkey !== null && isCopiedPasskey(passkey),
  };
}
