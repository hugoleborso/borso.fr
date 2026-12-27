import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireMemberSession } from '../auth/member-session.middleware';
import {
  masteryDefaultPathSchema,
  masteryDefaultRowSchema,
  masteryOverridePathSchema,
  masteryOverrideRowSchema,
  masterySongIdParamSchema,
} from './mastery.schema';
import {
  getAllMasteryOverrides,
  getAllScoreChanges,
  getMasteryDefaults,
  getMasteryOverridesForSong,
  getScoreHistoryOfSong,
  removeMasteryDefault,
  removeMasteryOverride,
  saveMasteryDefault,
  saveMasteryOverride,
} from './mastery.service';

function readNow(): Date {
  return new Date();
}

// @FollowsBlueprint controller-dispatch
export function buildMasteryRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/defaults', async (context) => {
      const defaults = await getMasteryDefaults();
      return context.json({ defaults });
    })
    .put('/defaults', zValidator('json', masteryDefaultRowSchema), async (context) => {
      const { seen, ...row } = context.req.valid('json');
      await saveMasteryDefault({ ...row, seen });
      return context.json(row);
    })
    .delete(
      '/defaults/:memberId/:instrumentId',
      zValidator('param', masteryDefaultPathSchema),
      async (context) => {
        const { memberId, instrumentId } = context.req.valid('param');
        const outcome = await removeMasteryDefault(memberId, instrumentId);
        if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ memberId, instrumentId, deleted: true });
      },
    )
    .get('/overrides', async (context) => {
      return context.json({ overrides: await getAllMasteryOverrides() });
    })
    .get('/history', async (context) => {
      return context.json({ changes: await getAllScoreChanges() });
    })
    .get('/overrides/:songId', zValidator('param', masterySongIdParamSchema), async (context) => {
      const { songId } = context.req.valid('param');
      const overrides = await getMasteryOverridesForSong(songId);
      return context.json({ overrides });
    })
    .get('/history/:songId', zValidator('param', masterySongIdParamSchema), async (context) => {
      const { songId } = context.req.valid('param');
      const changes = await getScoreHistoryOfSong(songId);
      return context.json({ changes });
    })
    .put('/overrides', zValidator('json', masteryOverrideRowSchema), async (context) => {
      const { seen, ...row } = context.req.valid('json');
      await saveMasteryOverride({ ...row, seen }, readNow());
      return context.json(row);
    })
    .delete(
      '/overrides/:memberId/:instrumentId/:songId',
      zValidator('param', masteryOverridePathSchema),
      async (context) => {
        const { memberId, instrumentId, songId } = context.req.valid('param');
        const outcome = await removeMasteryOverride({ memberId, instrumentId, songId }, readNow());
        if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ memberId, instrumentId, songId, deleted: true });
      },
    );
}
