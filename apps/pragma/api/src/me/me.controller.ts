import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import {
  passkeyIdParamSchema,
  passkeyLabelSchema,
  passkeyRegistrationSchema,
  passwordChangeSchema,
} from '../auth/credentials.schema';
import { readMemberId, requireMemberSession } from '../auth/member-session.middleware';
import {
  calendarFeedBodySchema,
  calendarFeedIdParamSchema,
} from '../calendar-feeds/calendar-feeds.schema';
import { memberContactSchema } from '../members/members.schema';
import {
  changePassword,
  finishPasskeyRegistration,
  listPasskeys,
  readSignedInMemberOnOpening,
  removeCalendarFeed,
  removePasskey,
  renamePasskey,
  saveCalendarFeed,
  saveOwnContactDetails,
  startPasskeyRegistration,
} from './me.service';

const SET_COOKIE_HEADER = 'set-cookie';

function forwardCookies(context: Context, setCookies: readonly string[]): void {
  for (const cookie of setCookies) context.header(SET_COOKIE_HEADER, cookie, { append: true });
}

function readNow(): Date {
  return new Date();
}

// @FollowsBlueprint controller-guarded-router
export function buildMeRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/', async (context) => {
      const member = await readSignedInMemberOnOpening(readMemberId(context), readNow());
      if (member === null) return context.json({ error: 'unknown-member' }, 404);
      return context.json(member);
    })
    .put('/contact', zValidator('json', memberContactSchema), async (context) => {
      const outcome = await saveOwnContactDetails(readMemberId(context), context.req.valid('json'));
      if (outcome.kind === 'empty') return context.json({ error: 'empty-update' }, 400);
      if (outcome.kind === 'not-found') return context.json({ error: 'unknown-member' }, 404);
      return context.json(outcome.member);
    })
    .post(
      '/calendar-feeds',
      zValidator('json', calendarFeedBodySchema, (result, context) => {
        if (!result.success) return context.json({ error: 'invalid-feed-address' }, 400);
      }),
      async (context) => {
        const outcome = await saveCalendarFeed(
          readMemberId(context),
          context.req.valid('json').address,
          readNow(),
        );
        if (outcome.kind === 'invalid-address') {
          return context.json({ error: 'invalid-feed-address' }, 400);
        }
        if (outcome.kind === 'too-many') {
          return context.json({ error: 'too-many-calendar-feeds' }, 409);
        }
        if (outcome.kind === 'member-gone') return context.json({ error: 'unknown-member' }, 404);
        return context.json({ calendarFeeds: outcome.calendarFeeds });
      },
    )
    .delete(
      '/calendar-feeds/:id',
      zValidator('param', calendarFeedIdParamSchema),
      async (context) => {
        const calendarFeeds = await removeCalendarFeed(
          readMemberId(context),
          context.req.valid('param').id,
        );
        return context.json({ calendarFeeds });
      },
    )
    .put(
      '/password',
      // eslint-disable-next-line borso/edit-names-what-was-seen -- a member changes only their own password
      zValidator('json', passwordChangeSchema),
      async (context) => {
        const { currentPassword, newPassword } = context.req.valid('json');
        const outcome = await changePassword({
          memberId: readMemberId(context),
          currentPassword,
          newPassword,
          now: readNow(),
          headers: context.req.raw.headers,
        });
        if (outcome.kind === 'unknown-member')
          return context.json({ error: 'unknown-member' }, 404);
        if (outcome.kind === 'invalid-password') {
          return context.json({ error: 'invalid-password' }, 401);
        }
        forwardCookies(context, outcome.session.setCookies);
        return context.json({ expiresAt: outcome.session.expiresAt });
      },
    )
    .get('/passkeys', async (context) => {
      return context.json({ passkeys: await listPasskeys(readMemberId(context)) });
    })
    .post('/passkeys/options', async (context) => {
      const outcome = await startPasskeyRegistration(
        readMemberId(context),
        context.req.raw.headers,
      );
      if (outcome.kind === 'unknown-member') return context.json({ error: 'unknown-member' }, 404);
      forwardCookies(context, outcome.setCookies);
      return context.json(outcome.options);
    })
    .post('/passkeys', zValidator('json', passkeyRegistrationSchema), async (context) => {
      const { label, response } = context.req.valid('json');
      const outcome = await finishPasskeyRegistration({
        label,
        response,
        now: readNow(),
        headers: context.req.raw.headers,
      });
      if (outcome.kind === 'verification-failed') {
        return context.json({ error: 'passkey-verification-failed' }, 401);
      }
      return context.json({ passkey: outcome.passkey }, 201);
    })
    .patch(
      '/passkeys/:passkeyId',
      zValidator('param', passkeyIdParamSchema),
      // eslint-disable-next-line borso/edit-names-what-was-seen -- a member names only their own passkeys
      zValidator('json', passkeyLabelSchema),
      async (context) => {
        const { passkeyId } = context.req.valid('param');
        const { label } = context.req.valid('json');
        const passkey = await renamePasskey(readMemberId(context), passkeyId, label);
        if (passkey === null) return context.json({ error: 'not-found' }, 404);
        return context.json({ passkey });
      },
    )
    .delete('/passkeys/:passkeyId', zValidator('param', passkeyIdParamSchema), async (context) => {
      const { passkeyId } = context.req.valid('param');
      const outcome = await removePasskey(readMemberId(context), passkeyId);
      if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
      return context.body(null, 204);
    });
}
