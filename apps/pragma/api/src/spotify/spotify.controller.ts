import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readMemberId, requireMemberSession } from '../auth/member-session.middleware';
import { spotifyCallbackQuerySchema } from './spotify.schema';
import {
  answerUnreadableReturn,
  completeAuthorization,
  readConnectionView,
  type ReportFailure,
  type SpotifyOptions,
  startAuthorization,
} from './spotify.service';

export type BuildSpotifyRoutersOptions = SpotifyOptions & {
  readonly reportFailure?: ReportFailure;
};

// @FollowsBlueprint controller-public-and-gated-routers
export function buildSpotifyRouters(options: BuildSpotifyRoutersOptions = {}) {
  const readClock = () => new Date((options.now ?? Date.now)());

  const publicRouter = new Hono().get(
    '/callback',
    zValidator('query', spotifyCallbackQuerySchema, (query, context) =>
      query.success ? undefined : context.redirect(answerUnreadableReturn()),
    ),
    async (context) => {
      const bandAddress = await completeAuthorization({
        spotifyReturn: context.req.valid('query'),
        now: readClock(),
        options,
        reportFailure: options.reportFailure,
      });
      return context.redirect(bandAddress);
    },
  );

  const gatedRouter = new Hono()
    .get('/connection', requireMemberSession, async (context) =>
      context.json(await readConnectionView(readClock(), options)),
    )
    .post('/authorization', requireMemberSession, async (context) => {
      const start = await startAuthorization(readMemberId(context), readClock(), options);
      if (start.kind === 'spotify-unavailable') return context.json({ error: start.kind }, 409);
      return context.json({ authorizeUrl: start.authorizeUrl });
    });

  return { publicRouter, gatedRouter };
}
