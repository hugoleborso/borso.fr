import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  answerSignedIn,
  forgetSessionCookie,
  readSessionAccount,
  rejectForeignOrigin,
} from './auth.middleware';
import { googleSignInInputSchema } from './auth.schema';
import {
  answerInvalidInput,
  AuthDeniedError,
  httpStatusForAuthDenial,
  readSignInConfiguration,
  signInWithGoogle,
  signOut,
} from './auth.service';

// @FollowsBlueprint controller-public-router
const authRouter = new Hono()
  .get('/config', (context) => context.json(readSignInConfiguration()))
  .get('/me', async (context) => context.json({ account: await readSessionAccount(context) }))
  .post(
    '/google',
    rejectForeignOrigin,
    zValidator('json', googleSignInInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const signIn = await signInWithGoogle(context.req.valid('json').credential, new Date());
        return answerSignedIn(context, signIn);
      } catch (error) {
        if (error instanceof AuthDeniedError) {
          return context.json(
            { error: 'auth denied', reason: error.reason },
            httpStatusForAuthDenial(error.reason),
          );
        }
        throw error;
      }
    },
  )
  .post('/logout', rejectForeignOrigin, async (context) => {
    const sessionId = forgetSessionCookie(context);
    if (sessionId !== undefined) await signOut(sessionId);
    return context.json({ ok: true });
  });

export { authRouter };
