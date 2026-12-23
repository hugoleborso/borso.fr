import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import {
  getMemberId,
  limitAssistantRegistrations,
  requireMember,
} from '../accounts/member-session.middleware';
import {
  authorizationQuerySchema,
  clientRegistrationSchema,
  consentDecisionSchema,
  consentQuerySchema,
  revocationRequestSchema,
  tokenRequestSchema,
} from './oauth.schema';
import {
  answerAuthorization,
  answerForm,
  answerRevocation,
  decideConsent,
  describeAuthorizationServerMetadata,
  describeConsent,
  describeProtectedResourceMetadata,
  disconnectAssistant,
  listAssistantGrants,
  refuseInvalidInput,
  registerAssistant,
} from './oauth.service';

const NO_CONTENT = 204;
const BAD_REQUEST = 400;
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };

interface ValidationResult {
  readonly success: boolean;
}

function refuseProtocolInputWith(error: string) {
  return (result: ValidationResult, context: Context) => {
    if (!result.success) return context.json({ error }, BAD_REQUEST, NO_STORE_HEADERS);
    return undefined;
  };
}

// @FollowsBlueprint controller-split-routers
export function buildOAuthRouters() {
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
      zValidator('query', authorizationQuerySchema, refuseProtocolInputWith('invalid_request')),
      async (context) => await answerAuthorization(context.req.raw),
    )
    .post(
      '/register',
      limitAssistantRegistrations,
      zValidator(
        'json',
        clientRegistrationSchema,
        refuseProtocolInputWith('invalid_client_metadata'),
      ),
      async (context) => await registerAssistant(context.req.raw, context.req.valid('json')),
    )
    .post(
      '/token',
      zValidator('form', tokenRequestSchema, refuseProtocolInputWith('invalid_request')),
      async (context) => await answerForm(context.req.raw, context.req.valid('form')),
    )
    .post(
      '/revoke',
      zValidator('form', revocationRequestSchema, refuseProtocolInputWith('invalid_request')),
      async (context) => await answerRevocation(context.req.raw, context.req.valid('form')),
    );

  const consentRouter = new Hono()
    .use('*', requireMember)
    .get('/consent', zValidator('query', consentQuerySchema, refuseInvalidInput), async (context) =>
      context.json(
        await describeConsent(context.req.valid('query').client_id, getMemberId(context)),
      ),
    )
    .post(
      '/consent',
      zValidator('json', consentDecisionSchema, refuseInvalidInput),
      async (context) => {
        const redirectTo = await decideConsent(context.req.valid('json'), context.req.raw.headers);
        return context.json({ redirectTo });
      },
    );

  const grantsRouter = new Hono()
    .use('*', requireMember)
    .get('/', async (context) =>
      context.json({ grants: await listAssistantGrants(getMemberId(context), new Date()) }),
    )
    .delete('/:id', async (context) => {
      await disconnectAssistant(getMemberId(context), context.req.param('id'));
      return context.body(null, NO_CONTENT);
    });

  return { discoveryRouter, authorizationRouter, consentRouter, grantsRouter };
}
