import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import {
  authorizationQuerySchema,
  clientRegistrationSchema,
  consentApprovalValidator,
  consentOptionsValidator,
  grantIdParamValidator,
} from './oauth.schema';
import {
  approveConsent,
  beginAuthorization,
  describeAuthorizationServerMetadata,
  describeProtectedResourceMetadata,
  exchangeToken,
  listAssistantGrants,
  locateMalformedAuthorization,
  readClientAddress,
  registerAssistantClient,
  reportFailureToErrorTracking,
  type ReportFailure,
  revokeAssistantGrant,
  revokeToken,
  startConsent,
} from './oauth.service';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };

export interface BuildOAuthRoutersOptions {
  readonly clock?: () => Date;
  readonly reportFailure?: ReportFailure;
}

interface ValidationResult {
  readonly success: boolean;
}

function answerInvalidWith(error: string) {
  return (result: ValidationResult, context: Context) => {
    if (!result.success) return context.json({ error }, 400, NO_STORE_HEADERS);
    return undefined;
  };
}

// @FollowsBlueprint controller-split-routers
export function buildOAuthRouters(options: BuildOAuthRoutersOptions = {}) {
  const clock = options.clock ?? (() => new Date());
  const reportFailure = options.reportFailure ?? reportFailureToErrorTracking;

  const discoveryRouter = new Hono()
    .get('/oauth-authorization-server', (context) =>
      context.json(describeAuthorizationServerMetadata()),
    )
    .get('/oauth-protected-resource', (context) =>
      context.json(describeProtectedResourceMetadata()),
    )
    .get('/oauth-protected-resource/mcp', (context) =>
      context.json(describeProtectedResourceMetadata()),
    );

  const authorizationRouter = new Hono()
    .get(
      '/authorize',
      zValidator('query', authorizationQuerySchema, (result, context) => {
        if (result.success) return undefined;
        return context.redirect(locateMalformedAuthorization(), 302);
      }),
      async (context) => {
        const outcome = await beginAuthorization(context.req.valid('query'), context.req.raw);
        if (outcome.kind === 'redirect') return context.redirect(outcome.location, 302);
        return outcome.response;
      },
    )
    .post(
      '/register',
      zValidator('json', clientRegistrationSchema, answerInvalidWith('invalid_client_metadata')),
      async (context) => {
        const outcome = await registerAssistantClient({
          registration: context.req.valid('json'),
          clientAddress: readClientAddress(context),
          now: clock(),
        });
        if (outcome.kind === 'rate-limited') return context.json({ error: 'rate-limited' }, 429);
        if (outcome.kind === 'invalid-redirect-uri') {
          return context.json({ error: 'invalid_redirect_uri' }, 400);
        }
        return outcome.response;
      },
    )
    .post(
      '/token',
      async (context) =>
        await exchangeToken({ request: context.req.raw, now: clock(), reportFailure }),
    )
    .post('/revoke', async (context) => await revokeToken(context.req.raw));

  const consentRouter = new Hono()
    .post('/options', consentOptionsValidator, async (context) =>
      context.json(await startConsent(context.req.valid('json').oauthQuery, clock())),
    )
    .post('/approval', consentApprovalValidator, async (context) => {
      const { oauthQuery, response } = context.req.valid('json');
      return context.json(
        await approveConsent({
          oauthQuery,
          response,
          clientAddress: readClientAddress(context),
          now: clock(),
        }),
      );
    });

  const grantsRouter = new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json({ items: await listAssistantGrants(clock()) }))
    .delete('/:id', grantIdParamValidator, async (context) => {
      await revokeAssistantGrant(context.req.valid('param').id);
      return context.json({ ok: true });
    });

  return { discoveryRouter, authorizationRouter, consentRouter, grantsRouter };
}
