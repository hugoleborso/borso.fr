import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  emailVerificationSchema,
  googleSignInSchema,
  guestSchema,
  passkeyRegistrationSchema,
  passkeySignInSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  passwordSignInSchema,
  profileChangeSchema,
  signUpSchema,
} from './accounts.schema';
import {
  askForPasswordReset,
  changeMe,
  chooseNewPassword,
  confirmEmail,
  finishPasskeyCreation,
  finishPasskeyEntry,
  readAccountConfig,
  readMe,
  refuseInvalidInput,
  resendVerification,
  signInGoogle,
  signInPassword,
  signOut,
  signUp,
  startGuest,
  startPasskeyCreation,
  startPasskeyEntry,
} from './accounts.service';
import {
  limitPasswordResetRequests,
  limitSignIns,
  limitSignUps,
  readOptionalSession,
  readPlayerId,
  requirePlayerId,
  writeCookies,
} from './player-session.middleware';

const CREATED = 201;

// @FollowsBlueprint controller-split-routers
export function buildAccountsRouter() {
  return new Hono()
    .get('/config', (context) => context.json(readAccountConfig()))
    .use('*', readOptionalSession)
    .post('/guest', zValidator('json', guestSchema, refuseInvalidInput), async (context) => {
      const signedIn = await startGuest(
        readPlayerId(context),
        context.req.raw.headers,
        context.req.valid('json').nickname ?? null,
        new Date(),
      );
      writeCookies(context, signedIn.cookies);
      return context.json({ player: signedIn.player }, CREATED);
    })
    .post(
      '/sign-up',
      limitSignUps,
      zValidator('json', signUpSchema, refuseInvalidInput),
      async (context) => {
        const signedUp = await signUp(
          context.req.valid('json'),
          context.req.raw.headers,
          new Date(),
        );
        writeCookies(context, signedUp.cookies);
        return context.json(
          { player: signedUp.player, emailDelivery: signedUp.emailDelivery },
          CREATED,
        );
      },
    )
    .post(
      '/sign-in/password',
      limitSignIns,
      zValidator('json', passwordSignInSchema, refuseInvalidInput),
      async (context) => {
        const signedIn = await signInPassword(context.req.valid('json'), context.req.raw.headers);
        writeCookies(context, signedIn.cookies);
        return context.json({ player: signedIn.player });
      },
    )
    .post(
      '/sign-in/google',
      zValidator('json', googleSignInSchema, refuseInvalidInput),
      async (context) => {
        const signedIn = await signInGoogle(
          context.req.valid('json').idToken,
          context.req.raw.headers,
        );
        writeCookies(context, signedIn.cookies);
        return context.json({ player: signedIn.player });
      },
    )
    .post('/sign-in/passkey/options', async (context) => {
      const started = await startPasskeyEntry(context.req.raw.headers);
      writeCookies(context, started.cookies);
      return context.json({ options: started.options });
    })
    .post(
      '/sign-in/passkey',
      zValidator('json', passkeySignInSchema, refuseInvalidInput),
      async (context) => {
        const signedIn = await finishPasskeyEntry(
          context.req.valid('json').response,
          context.req.raw.headers,
        );
        writeCookies(context, signedIn.cookies);
        return context.json({ player: signedIn.player });
      },
    )
    .post('/passkeys/options', async (context) => {
      const started = await startPasskeyCreation(
        readPlayerId(context),
        context.req.raw.headers,
        new Date(),
      );
      writeCookies(context, started.cookies);
      return context.json({ options: started.options });
    })
    .post(
      '/passkeys',
      zValidator('json', passkeyRegistrationSchema, refuseInvalidInput),
      async (context) => {
        requirePlayerId(context);
        const player = await finishPasskeyCreation(
          context.req.valid('json').response,
          context.req.raw.headers,
          new Date(),
        );
        return context.json({ player }, CREATED);
      },
    )
    .post(
      '/password-reset/request',
      limitPasswordResetRequests,
      zValidator('json', passwordResetRequestSchema, refuseInvalidInput),
      async (context) => {
        const emailDelivery = await askForPasswordReset(context.req.valid('json').email);
        return context.json({ emailDelivery });
      },
    )
    .post(
      '/password-reset',
      zValidator('json', passwordResetSchema, refuseInvalidInput),
      async (context) => {
        await chooseNewPassword(context.req.valid('json'));
        return context.json({ isReset: true });
      },
    )
    .post(
      '/email-verification',
      zValidator('json', emailVerificationSchema, refuseInvalidInput),
      async (context) => {
        await confirmEmail(context.req.valid('json').token);
        return context.json({ isVerified: true });
      },
    )
    .post('/email-verification/resend', async (context) => {
      const emailDelivery = await resendVerification(requirePlayerId(context));
      return context.json({ emailDelivery });
    })
    .post('/sign-out', async (context) => {
      writeCookies(context, await signOut(context.req.raw.headers));
      return context.json({ player: null });
    });
}

export function buildMeRouter() {
  return new Hono()
    .use('*', readOptionalSession)
    .get('/', async (context) => context.json({ player: await readMe(readPlayerId(context)) }))
    .patch('/', zValidator('json', profileChangeSchema, refuseInvalidInput), async (context) => {
      const player = await changeMe(
        requirePlayerId(context),
        context.req.valid('json'),
        new Date(),
      );
      return context.json({ player });
    });
}
