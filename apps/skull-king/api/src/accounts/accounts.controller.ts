import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readOptionalSession, readVisit, writeCookies } from './account-session.middleware';
import { registrationOptionsSchema, registrationSchema, signInSchema } from './accounts.schema';
import {
  finishRegistration,
  finishSignIn,
  readMe,
  readMyGames,
  refuseInvalidInput,
  signOut,
  startRegistration,
  startSignIn,
} from './accounts.service';

const CREATED = 201;

// @FollowsBlueprint controller-dispatch
export function buildAccountsRouter() {
  return new Hono()
    .use('*', readOptionalSession)
    .post(
      '/registration/options',
      zValidator('json', registrationOptionsSchema, refuseInvalidInput),
      async (context) => {
        const started = await startRegistration(context.req.valid('json').name);
        writeCookies(context, started.cookies);
        return context.json({ options: started.options });
      },
    )
    .post(
      '/registration',
      zValidator('json', registrationSchema, refuseInvalidInput),
      async (context) => {
        const signedIn = await finishRegistration(
          context.req.valid('json'),
          context.req.raw.headers,
        );
        writeCookies(context, signedIn.cookies);
        return context.json({ account: signedIn.account }, CREATED);
      },
    )
    .post('/sign-in/options', async (context) => {
      const started = await startSignIn();
      writeCookies(context, started.cookies);
      return context.json({ options: started.options });
    })
    .post('/sign-in', zValidator('json', signInSchema, refuseInvalidInput), async (context) => {
      const signedIn = await finishSignIn(
        context.req.valid('json').response,
        context.req.raw.headers,
      );
      writeCookies(context, signedIn.cookies);
      return context.json({ account: signedIn.account });
    })
    .post('/sign-out', async (context) => {
      writeCookies(context, await signOut(context.req.raw.headers));
      return context.json({ account: null });
    })
    .get('/me', async (context) => {
      const account = await readMe(readVisit(context).accountId);
      return context.json({ account });
    })
    .get('/me/games', async (context) => {
      const games = await readMyGames(readVisit(context));
      return context.json({ games });
    });
}
