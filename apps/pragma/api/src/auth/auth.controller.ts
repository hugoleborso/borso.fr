import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import { credentialsSchema } from './auth.schema';
import { bootstrapAuth, rotatePassword } from './auth.service';
import {
  attemptMemberLogin,
  type IssuedSession,
  readClientAddress,
  recoverPassword,
} from './credentials.service';
import {
  memberLoginSchema,
  passkeyAuthenticationSchema,
  recoverPasswordSchema,
} from './credentials.schema';
import { requireMemberSession } from './member-session.middleware';
import { finishPasskeyAuthentication, startPasskeyAuthentication } from './passkey.service';

const SET_COOKIE_HEADER = 'set-cookie';

export interface BuildAuthRouterOptions {
  readonly clock?: () => Date;
}

function forwardCookies(context: Context, setCookies: readonly string[]): void {
  for (const cookie of setCookies) context.header(SET_COOKIE_HEADER, cookie, { append: true });
}

function writeSessionCookie(context: Context, session: IssuedSession) {
  forwardCookies(context, session.setCookies);
}

/**
 * @Blueprint controller-split-routers
 * @BlueprintName Controller With Split Routers
 * @BlueprintUsage Use for a slice whose routes do not all share one gate, so an ungated route cannot be mounted by mistake.
 * @BlueprintDescription Returns three named routers rather than one: login, password recovery and the passkey challenge stay open, the bootstrap endpoint stays open because nothing exists yet to gate on, and rotate-password is built on a router that applies requireMemberSession to every route it carries. The clock arrives through the options argument, so a caller can drive the login window without a real clock, and the rate-limit buckets live in the database so every Lambda instance counts the same attempts. Better Auth writes the session cookie, so each route forwards the `set-cookie` headers its service hands back.
 */
export function buildAuthRouter(options: BuildAuthRouterOptions = {}) {
  const clock = options.clock ?? (() => new Date());

  const publicRouter = new Hono()
    .post('/login', zValidator('json', memberLoginSchema), async (context) => {
      const { username, password } = context.req.valid('json');
      const outcome = await attemptMemberLogin({
        username,
        password,
        clientAddress: readClientAddress(context),
        now: clock(),
        headers: context.req.raw.headers,
      });
      if (outcome.kind === 'rate-limited') return context.json({ error: 'rate-limited' }, 429);
      if (outcome.kind === 'not-bootstrapped') {
        return context.json({ error: 'auth-not-bootstrapped' }, 503);
      }
      if (outcome.kind === 'invalid-credentials') {
        return context.json({ error: 'invalid-credentials' }, 401);
      }
      writeSessionCookie(context, outcome.session);
      return context.json({ expiresAt: outcome.session.expiresAt, memberId: outcome.memberId });
    })
    .post('/recover-password', zValidator('json', recoverPasswordSchema), async (context) => {
      const body = context.req.valid('json');
      const outcome = await recoverPassword({
        ...body,
        clientAddress: readClientAddress(context),
        now: clock(),
        headers: context.req.raw.headers,
      });
      if (outcome.kind === 'rate-limited') return context.json({ error: 'rate-limited' }, 429);
      if (outcome.kind === 'not-bootstrapped') {
        return context.json({ error: 'auth-not-bootstrapped' }, 503);
      }
      if (outcome.kind === 'invalid-recovery') {
        return context.json({ error: 'invalid-recovery' }, 401);
      }
      writeSessionCookie(context, outcome.session);
      return context.json({ expiresAt: outcome.session.expiresAt, memberId: outcome.memberId });
    })
    .post('/passkey/authentication/options', async (context) => {
      const started = await startPasskeyAuthentication(context.req.raw.headers);
      forwardCookies(context, started.setCookies);
      return context.json(started.options);
    })
    .post(
      '/passkey/authentication/verify',
      zValidator('json', passkeyAuthenticationSchema),
      async (context) => {
        const { response } = context.req.valid('json');
        const outcome = await finishPasskeyAuthentication({
          response,
          now: clock(),
          headers: context.req.raw.headers,
        });
        if (outcome.kind === 'verification-failed') {
          return context.json({ error: 'passkey-verification-failed' }, 401);
        }
        writeSessionCookie(context, outcome.session);
        return context.json({ expiresAt: outcome.session.expiresAt, memberId: outcome.memberId });
      },
    );

  const bootstrapRouter = new Hono().post(
    '/set-password',
    zValidator('json', credentialsSchema),
    async (context) => {
      const { password } = context.req.valid('json');
      const outcome = await bootstrapAuth(password, clock());
      if (outcome.kind === 'already-bootstrapped') {
        return context.json({ error: 'already-bootstrapped' }, 409);
      }
      return context.json({ ok: true });
    },
  );

  const rotateRouter = new Hono()
    .use('*', requireMemberSession)
    .post('/rotate-password', zValidator('json', credentialsSchema), async (context) => {
      const { password } = context.req.valid('json');
      const outcome = await rotatePassword(password, clock());
      if (outcome.kind === 'not-bootstrapped') {
        return context.json({ error: 'auth-not-bootstrapped' }, 503);
      }
      return context.json({ ok: true });
    });

  return { publicRouter, bootstrapRouter, rotateRouter };
}
