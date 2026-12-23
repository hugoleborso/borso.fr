import { hashTokenHex } from '../helpers/crypto/token-hash.utils';

const TOKEN_PATH = '/oauth2/token';
const AUTHORIZATION_CODE_GRANT = 'authorization_code';
const CLAIM_IDENTIFIER_PREFIX = 'authorization-code-claim:';

export interface OAuthRequestLine {
  readonly method: string;
  readonly path: string;
  readonly body: string;
}

// @FollowsBlueprint utils-pure-module
export function readExchangedAuthorizationCode(line: OAuthRequestLine): string | null {
  if (line.method !== 'POST' || line.path !== TOKEN_PATH) return null;
  const form = new URLSearchParams(line.body);
  if (form.get('grant_type') !== AUTHORIZATION_CODE_GRANT) return null;
  return form.get('code');
}

export function selectAuthorizationCodeClaimIdentifier(code: string): string {
  return `${CLAIM_IDENTIFIER_PREFIX}${hashTokenHex(code)}`;
}
