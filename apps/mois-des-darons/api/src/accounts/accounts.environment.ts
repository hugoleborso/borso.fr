export interface AccountOrigins {
  readonly issuer: string;
  readonly siteOrigin: string;
}

const ISSUER_VARIABLE = 'OAUTH_ISSUER';
const SITE_ORIGIN_VARIABLE = 'OAUTH_CONSENT_ORIGIN';
const STAGE_VARIABLE = 'STAGE';
const DEV_STAGE = 'dev';

function readRequired(variableName: string): string {
  const value = process.env[variableName];
  if (value === undefined || value === '') throw new Error(`${variableName} is not set`);
  return value;
}

// @FollowsBlueprint environment-reader
export function readAccountOrigins(): AccountOrigins {
  return { issuer: readRequired(ISSUER_VARIABLE), siteOrigin: readRequired(SITE_ORIGIN_VARIABLE) };
}

export function isCookieSecure(): boolean {
  return process.env[STAGE_VARIABLE] !== DEV_STAGE;
}
