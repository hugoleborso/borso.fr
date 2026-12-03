import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const HANDLER_DECLARATION = 'function handler(';
const SERVE_HANDLER_DECLARATION = 'function serveRequest(';
const REDIRECT_HANDLER_DECLARATION = 'function canonicalHostResponse(';
const DISPATCHING_HANDLER = `function handler(event) {
  var response = canonicalHostResponse(event);
  return response === null ? serveRequest(event) : response;
}
`;

// @FollowsBlueprint cloudfront-function-source
const REDIRECT_FUNCTION_TEMPLATE = readFileSync(
  join(HERE, 'cf-canonical-host-redirect.code.js'),
  'utf8',
);
const RETIRED_SERVICE_WORKER_SOURCE = readFileSync(
  join(HERE, 'retired-service-worker.code.js'),
  'utf8',
);

export interface CanonicalHostRedirect {
  readonly canonicalHost: string;
  readonly retiredServiceWorkerPath?: string;
  readonly webAuthnRelatedOrigins?: readonly string[];
}

function serializeWebAuthnRelatedOrigins(origins: readonly string[] | undefined): string | null {
  return origins === undefined ? null : JSON.stringify({ origins });
}

function renameTheOneHandler(code: string, declaration: string): string {
  const handlerCount = code.split(HANDLER_DECLARATION).length - 1;
  if (handlerCount !== 1) {
    throw new Error(
      `withCanonicalHostRedirect: a CloudFront Function source must declare one handler, found ${handlerCount}.`,
    );
  }
  return code.replace(HANDLER_DECLARATION, declaration);
}

function fillRedirectTemplate(redirect: CanonicalHostRedirect): string {
  return REDIRECT_FUNCTION_TEMPLATE.replace(
    "'__CANONICAL_HOST__'",
    JSON.stringify(redirect.canonicalHost.toLowerCase()),
  )
    .replace(
      "'__RETIRED_SERVICE_WORKER_PATH__'",
      JSON.stringify(redirect.retiredServiceWorkerPath ?? null),
    )
    .replace("'__RETIRED_SERVICE_WORKER_SOURCE__'", () =>
      JSON.stringify(RETIRED_SERVICE_WORKER_SOURCE),
    )
    .replace("'__WEBAUTHN_RELATED_ORIGINS_DOCUMENT__'", () =>
      JSON.stringify(serializeWebAuthnRelatedOrigins(redirect.webAuthnRelatedOrigins)),
    );
}

export function withCanonicalHostRedirect(
  serveCode: string,
  redirect: CanonicalHostRedirect,
): string {
  return [
    renameTheOneHandler(serveCode, SERVE_HANDLER_DECLARATION),
    renameTheOneHandler(fillRedirectTemplate(redirect), REDIRECT_HANDLER_DECLARATION),
    DISPATCHING_HANDLER,
  ].join('\n');
}
