export interface RelyingParty {
  readonly id: string;
  readonly name: string;
  readonly origin: string;
}

const RELYING_PARTY_NAME = 'Archipel';
const RELYING_PARTY_ID_VARIABLE = 'WEBAUTHN_RELYING_PARTY_ID';
const SITE_ORIGIN_VARIABLE = 'WEBAUTHN_ORIGIN';
const GOOGLE_CLIENT_ID_VARIABLE = 'GOOGLE_CLIENT_ID';
const ACCOUNT_EMAIL_SENDER_VARIABLE = 'ACCOUNT_EMAIL_SENDER';
const STAGE_VARIABLE = 'STAGE';
const DEV_STAGE = 'dev';

function readOptional(variableName: string): string | null {
  const value = process.env[variableName];
  return value === undefined || value.length === 0 ? null : value;
}

function readRequired(variableName: string): string {
  const value = readOptional(variableName);
  if (value === null) throw new Error(`${variableName} is not set`);
  return value;
}

// @FollowsBlueprint environment-reader
export function readRelyingParty(): RelyingParty {
  return {
    id: readRequired(RELYING_PARTY_ID_VARIABLE),
    name: RELYING_PARTY_NAME,
    origin: readRequired(SITE_ORIGIN_VARIABLE),
  };
}

export function readSiteOrigin(): string | null {
  return readOptional(SITE_ORIGIN_VARIABLE);
}

export function readGoogleClientId(): string | null {
  return readOptional(GOOGLE_CLIENT_ID_VARIABLE);
}

export function readAccountEmailSender(): string | null {
  return readOptional(ACCOUNT_EMAIL_SENDER_VARIABLE);
}

export function isCookieSecure(): boolean {
  return process.env[STAGE_VARIABLE] !== DEV_STAGE;
}
