import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import { readMemberId, requireMemberSession } from '../auth/member-session.middleware';
import {
  setlistBreakCreateSchema,
  setlistBreakIdParamSchema,
  setlistBreakUpdateSchema,
  setlistBySessionParamSchema,
  setlistCreateSchema,
  setlistEntryBatchCreateSchema,
  setlistEntryCreateSchema,
  setlistEntryIdParamSchema,
  setlistEntryUpdateSchema,
  setlistCloseSchema,
  setlistIdParamSchema,
  setlistSongParamSchema,
  setlistVoteScoreSchema,
  setlistVoteStatusSchema,
  setlistLinkSchema,
  setlistRenameSchema,
  setlistReorderSchema,
  setlistSessionParamSchema,
} from './setlists.schema';
import {
  createSetlist,
  getEntries,
  getSetlistCatalogue,
  findSetlist,
  getSetlistsOfSession,
  linkSetlistToSession,
  removeSetlist,
  renameSetlist,
  unlinkSetlistFromSession,
} from './setlists.service';
import {
  addEntries,
  appendEntry,
  patchEntry,
  removeEntriesAndCompact,
  reorderEntries,
} from './setlist-entry.service';
import {
  getBreaks,
  insertBreak,
  removeBreakAndCompact,
  renameBreak,
} from './setlist-break.service';
import {
  closeVote,
  readClosingProposal,
  readVoteBoard,
  scoreSong,
  setVoteStatus,
} from './voting.service';

function readActor(context: Context) {
  return { memberId: readMemberId(context), now: new Date() };
}

// @FollowsBlueprint controller-dispatch
export function buildSetlistsRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/', async (context) => {
      const setlists = await getSetlistCatalogue();
      return context.json({ setlists });
    })
    .get(
      '/by-session/:sessionId',
      zValidator('param', setlistBySessionParamSchema),
      async (context) => {
        const { sessionId } = context.req.valid('param');
        const setlists = await getSetlistsOfSession(sessionId);
        return context.json({ setlists });
      },
    )
    .post('/', zValidator('json', setlistCreateSchema), async (context) => {
      const input = context.req.valid('json');
      const created = await createSetlist(input, readActor(context));
      if (created.kind === 'session-not-found')
        return context.json({ error: 'session-not-found' }, 404);
      return context.json({ setlist: created.setlist }, 201);
    })
    .get('/:id/votes', zValidator('param', setlistIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await readVoteBoard(id, readMemberId(context));
      if (outcome.kind === 'setlist-not-found') return context.json({ error: 'not-found' }, 404);
      return context.json(outcome.board);
    })
    .put(
      '/:id/vote-status',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistVoteStatusSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const { status, targetSongCount } = context.req.valid('json');
        const outcome = await setVoteStatus({ setlistId: id, status, targetSongCount });
        if (outcome.kind === 'setlist-not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ ok: true });
      },
    )
    .put(
      '/:id/votes/:songId',
      zValidator('param', setlistSongParamSchema),
      zValidator('json', setlistVoteScoreSchema),
      async (context) => {
        const { id, songId } = context.req.valid('param');
        const { points } = context.req.valid('json');
        const outcome = await scoreSong({
          setlistId: id,
          memberId: readMemberId(context),
          songId,
          points,
          now: new Date(),
        });
        if (outcome.kind === 'setlist-not-found') return context.json({ error: 'not-found' }, 404);
        if (outcome.kind === 'song-not-found') return context.json({ error: outcome.kind }, 404);
        if (outcome.kind === 'not-voting') return context.json({ error: 'not-voting' }, 409);
        if (outcome.kind === 'budget-exhausted') {
          return context.json({ error: 'budget-exhausted', budget: outcome.budget }, 409);
        }
        return context.json({ budget: outcome.budget, songId, points });
      },
    )
    .get('/:id/closing-proposal', zValidator('param', setlistIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await readClosingProposal(id);
      if (outcome.kind === 'setlist-not-found') return context.json({ error: 'not-found' }, 404);
      if (outcome.kind === 'not-voting') return context.json({ error: 'not-voting' }, 409);
      if (outcome.kind === 'no-votes') return context.json({ error: 'no-votes' }, 409);
      return context.json({ tallies: outcome.tallies });
    })
    .post(
      '/:id/close',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistCloseSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const outcome = await closeVote({ setlistId: id, ...context.req.valid('json') });
        if (outcome.kind === 'setlist-not-found') return context.json({ error: 'not-found' }, 404);
        if (outcome.kind === 'song-not-found') return context.json({ error: outcome.kind }, 404);
        if (outcome.kind === 'not-voting') return context.json({ error: 'not-voting' }, 409);
        if (outcome.kind === 'no-votes') return context.json({ error: 'no-votes' }, 409);
        return context.json({ ok: true });
      },
    )
    .get('/:id', zValidator('param', setlistIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const setlist = await findSetlist(id);
      if (setlist === null) return context.json({ error: 'not-found' }, 404);
      return context.json({ setlist });
    })
    .put(
      '/:id',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistRenameSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const { name } = context.req.valid('json');
        const renamed = await renameSetlist(id, name, readActor(context));
        if (renamed.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        if (renamed.kind === 'not-renamable') {
          return context.json({ error: 'setlist-not-renamable' }, 409);
        }
        return context.json({ setlist: renamed.setlist });
      },
    )
    .delete('/:id', zValidator('param', setlistIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await removeSetlist(id);
      if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
      return context.json({ id, deleted: true });
    })
    .post(
      '/:id/sessions',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistLinkSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const { sessionId } = context.req.valid('json');
        const linked = await linkSetlistToSession(id, sessionId, readActor(context));
        if (linked.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ setlistId: id, sessionId }, 201);
      },
    )
    .delete(
      '/:id/sessions/:sessionId',
      zValidator('param', setlistSessionParamSchema),
      async (context) => {
        const { id, sessionId } = context.req.valid('param');
        const outcome = await unlinkSetlistFromSession(id, sessionId, readActor(context));
        if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ setlistId: id, sessionId, unlinked: true });
      },
    )
    .get('/:id/entries', zValidator('param', setlistIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const setlistEntries = await getEntries(id);
      return context.json({ entries: setlistEntries });
    })
    .post(
      '/:id/entries',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistEntryCreateSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const input = context.req.valid('json');
        const appended = await appendEntry(id, input, readActor(context));
        if (appended.kind === 'id-taken') return context.json({ error: appended.kind }, 409);
        if (appended.kind !== 'ok') return context.json({ error: appended.kind }, 404);
        return context.json({ entry: appended.entry }, 201);
      },
    )
    .post(
      '/:id/entries/batch',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistEntryBatchCreateSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const input = context.req.valid('json');
        const added = await addEntries(id, input, readActor(context));
        if (added.kind === 'id-taken') return context.json({ error: added.kind }, 409);
        if (added.kind !== 'ok') return context.json({ error: added.kind }, 404);
        return context.json({ entries: added.entries }, 201);
      },
    )
    .put(
      '/:id/entries/:entryId',
      zValidator('param', setlistEntryIdParamSchema),
      zValidator('json', setlistEntryUpdateSchema),
      async (context) => {
        const { id, entryId } = context.req.valid('param');
        const input = context.req.valid('json');
        const updated = await patchEntry(id, entryId, input, readActor(context));
        if (updated.kind === 'empty') return context.json({ error: 'empty-update' }, 400);
        if (updated.kind !== 'ok') return context.json({ error: updated.kind }, 404);
        return context.json({ entry: updated.entry });
      },
    )
    .delete(
      '/:id/entries/:entryId',
      zValidator('param', setlistEntryIdParamSchema),
      async (context) => {
        const { id, entryId } = context.req.valid('param');
        const outcome = await removeEntriesAndCompact(id, [entryId], readActor(context));
        if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ id: entryId, deleted: true });
      },
    )
    .put(
      '/:id/reorder',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistReorderSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const { entryIds } = context.req.valid('json');
        const updated = await reorderEntries(id, entryIds, readActor(context));
        if (updated.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ id, entryIds: updated.orderedIds });
      },
    )
    .get('/:id/breaks', zValidator('param', setlistIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      return context.json({ breaks: await getBreaks(id) });
    })
    .post(
      '/:id/breaks',
      zValidator('param', setlistIdParamSchema),
      zValidator('json', setlistBreakCreateSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const inserted = await insertBreak(id, context.req.valid('json'), readActor(context));
        if (inserted.kind === 'id-taken') return context.json({ error: inserted.kind }, 409);
        if (inserted.kind !== 'ok') return context.json({ error: inserted.kind }, 404);
        return context.json({ setlistBreak: inserted.setlistBreak, breaks: inserted.breaks }, 201);
      },
    )
    .put(
      '/:id/breaks/:breakId',
      zValidator('param', setlistBreakIdParamSchema),
      zValidator('json', setlistBreakUpdateSchema),
      async (context) => {
        const { id, breakId } = context.req.valid('param');
        const { label } = context.req.valid('json');
        const renamed = await renameBreak(id, breakId, label, readActor(context));
        if (renamed.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ setlistBreak: renamed.setlistBreak, breaks: renamed.breaks });
      },
    )
    .delete(
      '/:id/breaks/:breakId',
      zValidator('param', setlistBreakIdParamSchema),
      async (context) => {
        const { id, breakId } = context.req.valid('param');
        const outcome = await removeBreakAndCompact(id, breakId, readActor(context));
        if (outcome.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ id: breakId, deleted: true, breaks: outcome.breaks });
      },
    );
}
