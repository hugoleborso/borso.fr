import {
  sessionCreateSchema,
  sessionFindToolInputSchema,
  sessionSaveToolInputSchema,
  sessionSeenToolInputSchema,
  sessionUpdateSchema,
} from './sessions.schema';
import {
  buildSeenUpdate,
  confirmUpdate,
  createSession,
  defineDeletion,
  defineTool,
  listSessionsForTool,
  pageItems,
  parseToolFields,
  patchSession,
  removeSession,
  resolveFriendsCounts,
  resolveSessionId,
} from './sessions.service';

const SESSION_PAGE_SIZE = 20;

// @FollowsBlueprint controller-dispatch
export const SESSION_TOOLS = [
  defineTool({
    name: 'find_sessions',
    description:
      'List concerts and practices, soonest first (`when`: upcoming, past latest first, or all).',
    routes: ['GET /api/sessions'],
    inputSchema: sessionFindToolInputSchema,
    run: async ({ when, kind, limit, cursor }, actor) => {
      const sessions = await listSessionsForTool(when, kind, actor.now);
      const page = pageItems(sessions, { limit, cursor }, SESSION_PAGE_SIZE);
      return {
        kind: 'answered',
        body: { sessions: page.items, total: page.total, nextCursor: page.nextCursor },
      };
    },
  }),
  defineTool({
    name: 'save_session',
    description:
      'Add a session: `kind` `concert` (with `venue`, `capacity`) or `practice`, `date` ISO 8601. With `session` (id, `next`, a day YYYY-MM-DD…), change the fields given.',
    routes: ['POST /api/sessions', 'PUT /api/sessions/:id'],
    inputSchema: sessionSaveToolInputSchema,
    run: async ({ session, seen, ...named }, actor) => {
      const fields = await resolveFriendsCounts(named);
      if (session === undefined) {
        const creation = seen === undefined ? fields : { ...fields, seen };
        const created = await createSession(parseToolFields(sessionCreateSchema, creation), actor);
        if (created.kind !== 'ok') return { kind: 'refused', body: { error: created.kind } };
        const { id, kind, date } = created.session;
        return { kind: 'answered', body: { id, kind, date: date.toISOString() } };
      }
      const id = await resolveSessionId(session, actor.now);
      const changes = parseToolFields(sessionUpdateSchema, fields);
      const seenUpdate = await buildSeenUpdate(
        seen,
        sessionSeenToolInputSchema,
        resolveFriendsCounts,
      );
      const outcome = await patchSession(id, { ...changes, seen: seenUpdate }, actor);
      if (outcome.kind === 'empty') return { kind: 'refused', body: { error: 'empty-update' } };
      if (outcome.kind !== 'ok') return { kind: 'refused', body: { error: outcome.kind } };
      return { kind: 'answered', body: confirmUpdate(id, changes) };
    },
  }),
];

export const SESSION_DELETION = defineDeletion({
  route: 'DELETE /api/sessions/:id',
  remove: async (reference, actor) => {
    const id = await resolveSessionId(reference, actor.now);
    const outcome = await removeSession(id);
    if (outcome === 'not-found') return { kind: 'refused', body: { error: 'not-found' } };
    return { kind: 'answered', body: { id, deleted: true } };
  },
});
