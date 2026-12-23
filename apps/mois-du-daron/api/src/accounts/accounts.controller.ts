import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { signInSchema, signUpSchema } from './accounts.schema';
import { refuseInvalidInput, signIn, signOut, signUp } from './accounts.service';
import { limitSignIns, limitSignUps, writeCookies } from './member-session.middleware';

const CREATED = 201;

// @FollowsBlueprint controller-split-routers
export function buildAccountsRouter() {
  return new Hono()
    .post(
      '/sign-up',
      limitSignUps,
      zValidator('json', signUpSchema, refuseInvalidInput),
      async (context) => {
        const signedIn = await signUp(context.req.valid('json'), context.req.raw.headers);
        writeCookies(context, signedIn.cookies);
        return context.json({ member: signedIn.member }, CREATED);
      },
    )
    .post(
      '/sign-in',
      limitSignIns,
      zValidator('json', signInSchema, refuseInvalidInput),
      async (context) => {
        const signedIn = await signIn(context.req.valid('json'), context.req.raw.headers);
        writeCookies(context, signedIn.cookies);
        return context.json({ member: signedIn.member });
      },
    )
    .post('/sign-out', async (context) => {
      writeCookies(context, await signOut(context.req.raw.headers));
      return context.json({ member: null });
    });
}
