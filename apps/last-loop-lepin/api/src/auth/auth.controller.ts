import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import {
  answerSignedIn,
  forgetSessionCookie,
  readSessionAccount,
  rejectForeignOrigin,
} from './auth.middleware';
import {
  googleSignInInputSchema,
  newPasswordInputSchema,
  passwordResetRequestInputSchema,
  passwordSignInInputSchema,
  passwordSignUpInputSchema,
} from './auth.schema';
import {
  answerInvalidInput,
  AuthDeniedError,
  httpStatusForAuthDenial,
  readSignInConfiguration,
  type SignInResult,
  signInWithGoogle,
  signOut,
} from './auth.service';
import { signInWithPassword, signUpWithPassword } from './password-account.service';
import { chooseNewPassword, requestPasswordReset } from './password-reset.service';

async function answerDenials<Answer>(context: Context, answering: () => Promise<Answer>) {
  try {
    return await answering();
  } catch (error) {
    if (error instanceof AuthDeniedError) {
      return context.json(
        { error: 'auth denied', reason: error.reason },
        httpStatusForAuthDenial(error.reason),
      );
    }
    throw error;
  }
}

async function answerSignIn(context: Context, signingIn: () => Promise<SignInResult>) {
  return answerDenials(context, async () => answerSignedIn(context, await signingIn()));
}

async function signOutBrowser(context: Context): Promise<void> {
  const cookieHeader = forgetSessionCookie(context);
  if (cookieHeader !== undefined) await signOut(cookieHeader);
}

// @FollowsBlueprint controller-public-router
const authRouter = new Hono()
  .get('/config', (context) => context.json(readSignInConfiguration()))
  .get('/me', async (context) => context.json({ account: await readSessionAccount(context) }))
  .post(
    '/google',
    rejectForeignOrigin,
    zValidator('json', googleSignInInputSchema, answerInvalidInput),
    async (context) =>
      answerSignIn(context, () =>
        signInWithGoogle(context.req.valid('json').credential, new Date()),
      ),
  )
  .post(
    '/password/sign-up',
    rejectForeignOrigin,
    zValidator('json', passwordSignUpInputSchema, answerInvalidInput),
    async (context) =>
      answerSignIn(context, () => signUpWithPassword(context.req.valid('json'), new Date())),
  )
  .post(
    '/password/sign-in',
    rejectForeignOrigin,
    zValidator('json', passwordSignInInputSchema, answerInvalidInput),
    async (context) =>
      answerSignIn(context, () => signInWithPassword(context.req.valid('json'), new Date())),
  )
  .post(
    '/password/reset-request',
    rejectForeignOrigin,
    zValidator('json', passwordResetRequestInputSchema, answerInvalidInput),
    async (context) =>
      answerDenials(context, async () => {
        await requestPasswordReset(context.req.valid('json'), new Date());
        return context.json({ ok: true });
      }),
  )
  .post(
    '/password/reset',
    rejectForeignOrigin,
    zValidator('json', newPasswordInputSchema, answerInvalidInput),
    async (context) =>
      answerDenials(context, async () => {
        await chooseNewPassword(context.req.valid('json'), new Date());
        await signOutBrowser(context);
        return context.json({ ok: true });
      }),
  )
  .post('/logout', rejectForeignOrigin, async (context) => {
    await signOutBrowser(context);
    return context.json({ ok: true });
  });

export { authRouter };
