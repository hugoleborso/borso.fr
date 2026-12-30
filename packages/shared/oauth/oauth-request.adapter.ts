import {
  readExchangedAuthorizationCode,
  selectAuthorizationCodeClaimIdentifier,
} from './oauth-code-claim.utils';
import { toBetterAuthOAuthRequest } from './oauth-path-alias.utils';

const CLAIM_VALUE = '{}';
const SPENT_CODE_REFUSAL = { error_description: 'invalid code', error: 'invalid_grant' };
const BAD_REQUEST_STATUS = 400;
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };

interface CodeClaimStore {
  readonly reserveVerificationValue: (data: {
    identifier: string;
    value: string;
    expiresAt: Date;
  }) => Promise<boolean>;
  readonly deleteVerificationByIdentifier: (identifier: string) => Promise<void>;
}

export interface OAuthRequestHandler {
  readonly handler: (request: Request) => Promise<Response>;
  readonly $context: Promise<{ readonly internalAdapter: CodeClaimStore }>;
}

async function readCodeOf(request: Request): Promise<string | null> {
  return readExchangedAuthorizationCode({
    method: request.method,
    path: new URL(request.url).pathname,
    body: await request.clone().text(),
  });
}

async function answerCodeExchangeHoldingItsClaim(
  accountHandling: OAuthRequestHandler,
  request: Request,
  code: string,
  codeLifetimeMilliseconds: number,
): Promise<Response> {
  const { internalAdapter } = await accountHandling.$context;
  const identifier = selectAuthorizationCodeClaimIdentifier(code);
  const isClaimed = await internalAdapter.reserveVerificationValue({
    identifier,
    value: CLAIM_VALUE,
    expiresAt: new Date(Date.now() + codeLifetimeMilliseconds),
  });
  if (!isClaimed) {
    return Response.json(SPENT_CODE_REFUSAL, {
      status: BAD_REQUEST_STATUS,
      headers: NO_STORE_HEADERS,
    });
  }
  try {
    return await accountHandling.handler(request);
  } finally {
    await internalAdapter.deleteVerificationByIdentifier(identifier);
  }
}

// @FollowsBlueprint adapter-external-service
export async function answerOAuthRequest(
  accountHandling: OAuthRequestHandler,
  request: Request,
  codeLifetimeMilliseconds: number,
): Promise<Response> {
  const aliased = await toBetterAuthOAuthRequest(request);
  const code = await readCodeOf(aliased);
  if (code === null) return await accountHandling.handler(aliased);
  return await answerCodeExchangeHoldingItsClaim(
    accountHandling,
    aliased,
    code,
    codeLifetimeMilliseconds,
  );
}
