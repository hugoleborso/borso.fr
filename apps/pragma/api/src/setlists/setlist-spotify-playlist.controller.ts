import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireMemberSession } from '../auth/member-session.middleware';
import { rememberWrittenRoots } from '../realtime/stale-scope.middleware';
import type { BuildSpotifyRoutersOptions } from '../spotify/spotify.controller';
import { exportSetlistToSpotify } from './setlist-spotify-playlist.service';
import { setlistIdParamSchema, setlistSpotifyPlaylistSchema } from './setlists.schema';

// @FollowsBlueprint controller-dispatch
export function buildSetlistSpotifyPlaylistRouter(options: BuildSpotifyRoutersOptions = {}) {
  return new Hono().put(
    '/:id/spotify-playlist',
    requireMemberSession,
    zValidator('param', setlistIdParamSchema),
    // eslint-disable-next-line borso/edit-names-what-was-seen -- an export of the stored setlist, whose body only names an untitled one
    zValidator('json', setlistSpotifyPlaylistSchema),
    async (context) => {
      const outcome = await exportSetlistToSpotify({
        setlistId: context.req.valid('param').id,
        untitledName: context.req.valid('json').name,
        now: new Date((options.now ?? Date.now)()),
        options,
        reportFailure: options.reportFailure,
      });
      if (outcome.kind === 'setlist-not-found') return context.json({ error: outcome.kind }, 404);
      if (outcome.kind === 'spotify-refused') return context.json({ error: outcome.kind }, 502);
      if (outcome.kind !== 'ok') return context.json({ error: outcome.kind }, 409);
      rememberWrittenRoots(context, ['setlists', 'songs']);
      return context.json({ setlist: outcome.setlist, songs: outcome.songs });
    },
  );
}
