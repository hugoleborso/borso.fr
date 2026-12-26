import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { etag } from 'hono/etag';
import { buildAudienceRouter } from './audience/audience.controller';
import { buildTestSeedRouter } from './__test/test-seed.controller';
import { type BuildAuthRouterOptions, buildAuthRouter } from './auth/auth.controller';
import { buildBandLinksRouter } from './band-links/band-links.controller';
import { buildBarsRouter } from './bars/bars.controller';
import { buildCompositionsRouter } from './compositions/compositions.controller';
import { buildConcertRegistrationsRouter } from './concert-registrations/concert-registrations.controller';
import { buildFreeSlotsRouter } from './free-slots/free-slots.controller';
import { reportTaggedFailure } from './helpers/observability/error-reporting.adapter';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { answerUnhandledError } from './helpers/observability/unhandled-error.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';
import { buildIdempotentWriteGate } from './idempotent-writes/idempotent-writes.middleware';
import { buildImprovementsRouter } from './improvements/improvements.controller';
import { buildInspirationsRouter } from './inspirations/inspirations.controller';
import { buildInstrumentsRouter } from './instruments/instruments.controller';
import { buildMasteryRouter } from './mastery/mastery.controller';
import { type BuildMcpRouterOptions, buildMcpRouter } from './mcp/mcp.controller';
import { buildMeRouter } from './me/me.controller';
import { buildMembersRouter } from './members/members.controller';
import { type BuildOAuthRoutersOptions, buildOAuthRouters } from './oauth/oauth.controller';
import { buildNotificationsRouter } from './notifications/notifications.controller';
import { buildOutreachRouter } from './outreach/outreach.controller';
import { buildReadBatchRouter } from './read-batch/read-batch.controller';
import { buildRealtimeRouter } from './realtime/realtime.controller';
import type { StaleBroadcastSettings } from './realtime/realtime.service';
import { buildWrittenRootsAnnouncer } from './realtime/stale-scope.middleware';
import { READ_BATCH_PATH } from '@domain/read-batch.core';
import { buildSessionsRouter } from './sessions/sessions.controller';
import { buildSetlistSpotifyPlaylistRouter } from './setlists/setlist-spotify-playlist.controller';
import { buildSetlistsRouter } from './setlists/setlists.controller';
import { buildWholeBandSetlistsRouter } from './setlists/whole-band-setlists.controller';
import { buildSketchesRouter } from './sketches/sketches.controller';
import { buildSongsRouter } from './songs/songs.controller';
import { type BuildSpotifyRoutersOptions, buildSpotifyRouters } from './spotify/spotify.controller';
import { buildStreaksRouter } from './streaks/streaks.controller';
import { buildStudiesRouter } from './studies/studies.controller';
import { buildTakesRouter } from './takes/takes.controller';
import { buildTasksRouter } from './tasks/tasks.controller';
import { buildGearItemsRouter } from './gear-items/gear-items.controller';
import { buildTransitionCommentsRouter } from './transitions/transitions.controller';
import { buildUploadsRouter } from './uploads/uploads.controller';

export interface CreateAppOptions {
  readonly auth?: BuildAuthRouterOptions;
  readonly oauth?: BuildOAuthRoutersOptions;
  readonly mcp?: BuildMcpRouterOptions;
  readonly spotify?: BuildSpotifyRoutersOptions;
  readonly realtime?: Partial<StaleBroadcastSettings>;
}

const STALE_BROADCAST_BUDGET_MILLISECONDS = 1_500;

function readStaleBroadcastSettings(
  overrides: Partial<StaleBroadcastSettings> = {},
): StaleBroadcastSettings {
  return {
    budgetMilliseconds: overrides.budgetMilliseconds ?? STALE_BROADCAST_BUDGET_MILLISECONDS,
    reportFailure: overrides.reportFailure ?? reportTaggedFailure,
  };
}

/**
 * @Blueprint api-composition-root
 * @BlueprintName Api Composition Root
 * @BlueprintUsage Use for the single module that mounts every slice router and whose inferred type is the front end's contract.
 * @BlueprintDescription Chains every `.route()` call in one unbroken expression, because assigning the app to a variable and calling `.route` on it separately drops the accumulated route types that `hc<AppRouter>` reads on the front end. Each slice applies its own gate inside its own chain, and `createApp` mounts the test-seed router outside this expression so it never enters the exported type.
 */
function buildAppRouter(options: CreateAppOptions = {}) {
  const { publicRouter, bootstrapRouter, rotateRouter } = buildAuthRouter(options.auth ?? {});
  const audience = buildAudienceRouter();
  const concertRegistrations = buildConcertRegistrationsRouter();
  const spotify = buildSpotifyRouters(options.spotify);
  const oauth = buildOAuthRouters(options.oauth ?? {});
  return new Hono()
    .use('*', traceRequests)
    .use('*', recordWideEvents)
    .use('*', etag())
    .use('*', cors())
    .use('*', buildIdempotentWriteGate())
    .use('*', buildWrittenRootsAnnouncer(readStaleBroadcastSettings(options.realtime)))
    .onError(answerUnhandledError)
    .get('/api/health', (context) => context.json({ ok: true }))
    .route('/api/auth', publicRouter)
    .route('/api/admin', bootstrapRouter)
    .route('/api/admin', rotateRouter)
    .route('/api/me', buildMeRouter())
    .route('/api/instruments', buildInstrumentsRouter())
    .route('/api/improvements', buildImprovementsRouter())
    .route('/api/members', buildMembersRouter())
    .route('/api/songs', buildSongsRouter())
    .route('/api/mastery', buildMasteryRouter())
    .route('/api/sessions', buildSessionsRouter())
    .route('/api/free-slots', buildFreeSlotsRouter())
    .route('/api/setlists', buildWholeBandSetlistsRouter())
    .route('/api/setlists', buildSetlistsRouter())
    .route('/api/setlists', buildSetlistSpotifyPlaylistRouter(options.spotify))
    .route('/api/transition-comments', buildTransitionCommentsRouter())
    .route('/api/bars', buildBarsRouter())
    .route('/api/band-links', buildBandLinksRouter())
    .route('/api/outreach', buildOutreachRouter())
    .route('/api/tasks', buildTasksRouter())
    .route('/api/gear-items', buildGearItemsRouter())
    .route('/api/studies', buildStudiesRouter())
    .route('/api/streaks', buildStreaksRouter())
    .route('/api/uploads', buildUploadsRouter())
    .route('/api/takes', buildTakesRouter())
    .route('/api/inspirations', buildInspirationsRouter())
    .route('/api/compositions', buildCompositionsRouter())
    .route('/api/sketches', buildSketchesRouter())
    .route('/api/notifications', buildNotificationsRouter())
    .route('/api/realtime', buildRealtimeRouter())
    .route('/api/audience', audience.publicRouter)
    .route('/api/audience', audience.gatedRouter)
    .route('/api/concert-registrations', concertRegistrations.publicRouter)
    .route('/api/concert-registrations', concertRegistrations.gatedRouter)
    .route('/api/spotify', spotify.publicRouter)
    .route('/api/spotify', spotify.gatedRouter)
    .route('/api/oauth', oauth.consentRouter)
    .route('/api/assistant-grants', oauth.grantsRouter)
    .route('/mcp', buildMcpRouter(options.mcp ?? {}))
    .route('/oauth', oauth.authorizationRouter)
    .route('/.well-known', oauth.discoveryRouter);
}

export type AppRouter = ReturnType<typeof buildAppRouter>;

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';
const TEST_SEED_FLAG_ON = '1';

export function createApp(options: CreateAppOptions = {}): Hono {
  const app = buildAppRouter(options);
  app.route(
    READ_BATCH_PATH,
    buildReadBatchRouter((request, environment) => app.fetch(request, environment)),
  );
  const isTestSeedEnabled = process.env[TEST_SEED_FLAG] === TEST_SEED_FLAG_ON;
  if (isTestSeedEnabled) {
    app.route('/api/__test', buildTestSeedRouter());
  }
  return app;
}
