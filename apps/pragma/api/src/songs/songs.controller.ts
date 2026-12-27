import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readMemberId, requireMemberSession } from '../auth/member-session.middleware';
import {
  externalSearchQuerySchema,
  songCreateInputSchema,
  songIdParamSchema,
  songUpdateInputSchema,
} from './songs.schema';
import {
  createSong,
  findSongById,
  getSongs,
  patchSong,
  removeSong,
  searchExternalSongs,
} from './songs.service';
import { readSongPreview } from './song-preview.service';

/**
 * @Blueprint controller-dispatch
 * @BlueprintName Controller Dispatch
 * @BlueprintUsage Use for every Hono route. Validate input, call one service method, shape the response.
 * @BlueprintDescription Builds the song routes. Each handler runs zValidator on the request, calls a single songs.service function, and returns context.json with a status code. No business condition, and no map, filter, or reduce over domain data.
 */
export function buildSongsRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/', async (context) => {
      const songs = await getSongs();
      return context.json({ songs });
    })
    .get('/search', zValidator('query', externalSearchQuerySchema), async (context) => {
      const { q } = context.req.valid('query');
      const outcome = await searchExternalSongs(q);
      if (outcome.kind === 'unavailable') {
        return context.json({ error: 'external-search-unavailable' }, 503);
      }
      return context.json({ hits: outcome.hits });
    })
    .get('/:id', zValidator('param', songIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const song = await findSongById(id);
      if (song === null) return context.json({ error: 'not-found' }, 404);
      return context.json({ song });
    })
    .get('/:id/preview', zValidator('param', songIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await readSongPreview(id);
      if (outcome.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
      if (outcome.kind === 'unavailable') {
        return context.json({ error: 'external-preview-unavailable' }, 503);
      }
      return context.json({ previewUrl: outcome.previewUrl });
    })
    .post('/', zValidator('json', songCreateInputSchema), async (context) => {
      const input = context.req.valid('json');
      const outcome = await createSong(input, {
        memberId: readMemberId(context),
        now: new Date(),
      });
      if (outcome.kind === 'deezer-track-taken') {
        return context.json(
          { error: outcome.kind, songId: outcome.holder.id, songTitle: outcome.holder.title },
          409,
        );
      }
      return context.json({ song: outcome.song }, 201);
    })
    .put(
      '/:id',
      zValidator('param', songIdParamSchema),
      zValidator('json', songUpdateInputSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const input = context.req.valid('json');
        const updatedSong = await patchSong(id, input, {
          memberId: readMemberId(context),
          now: new Date(),
        });
        if (updatedSong.kind === 'empty') return context.json({ error: 'empty-update' }, 400);
        if (updatedSong.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        if (updatedSong.kind === 'holds-source-tracks') {
          return context.json({ error: 'song-holds-source-tracks' }, 400);
        }
        if (updatedSong.kind === 'source-tracks-conflict') {
          return context.json({ error: updatedSong.kind }, 409);
        }
        if (updatedSong.kind === 'deezer-track-taken') {
          return context.json(
            {
              error: updatedSong.kind,
              songId: updatedSong.holder.id,
              songTitle: updatedSong.holder.title,
            },
            409,
          );
        }
        return context.json({ song: updatedSong.song });
      },
    )
    .delete('/:id', zValidator('param', songIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await removeSong(id);
      if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
      return context.json({ id, deleted: true });
    });
}
