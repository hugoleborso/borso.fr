import { type Context, Hono } from 'hono';
import {
  passkeyIdValidator,
  registrationOptionsValidator,
  webauthnResponseValidator,
} from './auth.schema';
import {
  type AccountHandlingAnswer,
  endSession,
  finishAuthentication,
  finishRegistration,
  listRegisteredPasskeys,
  readClientAddress,
  readSessionStatus,
  removePasskey,
  startAuthentication,
  startRegistration,
} from './auth.service';
import { requireSession } from './session.middleware';

const SET_COOKIE_HEADER = 'set-cookie';
const OK_BODY = { ok: true } as const;

export interface BuildAuthRouterOptions {
  readonly clock?: () => Date;
}

function forwardSetCookies(context: Context, answer: AccountHandlingAnswer<unknown>): void {
  for (const cookie of answer.setCookies)
    context.header(SET_COOKIE_HEADER, cookie, { append: true });
}

// @FollowsBlueprint controller-split-routers
export function buildAuthRouter(options: BuildAuthRouterOptions = {}) {
  const clock = options.clock ?? (() => new Date());

  const sessionRouter = new Hono().get('/', async (context) =>
    context.json(await readSessionStatus(context.req.raw.headers)),
  );

  const ceremonyRouter = new Hono()
    .post('/registration/options', registrationOptionsValidator, async (context) => {
      const answer = await startRegistration({
        code: context.req.valid('json').code,
        headers: context.req.raw.headers,
        clientAddress: readClientAddress(context),
        now: clock(),
      });
      forwardSetCookies(context, answer);
      return context.json(answer.body);
    })
    .post('/registration/verification', webauthnResponseValidator, async (context) => {
      const answer = await finishRegistration({
        response: context.req.valid('json').response,
        headers: context.req.raw.headers,
      });
      forwardSetCookies(context, answer);
      return context.json(OK_BODY);
    })
    .post('/login/options', async (context) => {
      const answer = await startAuthentication(context.req.raw.headers);
      forwardSetCookies(context, answer);
      return context.json(answer.body);
    })
    .post('/login/verification', webauthnResponseValidator, async (context) => {
      const answer = await finishAuthentication({
        response: context.req.valid('json').response,
        headers: context.req.raw.headers,
        clientAddress: readClientAddress(context),
        now: clock(),
      });
      forwardSetCookies(context, answer);
      return context.json(OK_BODY);
    })
    .post('/logout', async (context) => {
      forwardSetCookies(context, await endSession(context.req.raw.headers));
      return context.json(OK_BODY);
    });

  const passkeysRouter = new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json({ items: await listRegisteredPasskeys() }))
    .delete('/:id', passkeyIdValidator, async (context) => {
      await removePasskey(context.req.valid('param').id);
      return context.json(OK_BODY);
    });

  return { sessionRouter, ceremonyRouter, passkeysRouter };
}
