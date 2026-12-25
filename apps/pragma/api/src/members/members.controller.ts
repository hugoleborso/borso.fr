import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireMemberSession } from '../auth/member-session.middleware';
import {
  createMemberSchema,
  memberIdParamSchema,
  memberInstrumentAssignmentSchema,
  updateMemberSchema,
} from './members.schema';
import {
  assignInstrumentsToMember,
  createMember,
  getAllMemberInstruments,
  getMemberInstruments,
  getMembersSortedByFirstName,
  patchMember,
  removeMember,
} from './members.service';

// @FollowsBlueprint controller-dispatch
export function buildMembersRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/', async (context) => {
      const members = await getMembersSortedByFirstName();
      return context.json({ members });
    })
    .get('/instruments', async (context) => {
      return context.json({ memberInstruments: await getAllMemberInstruments() });
    })
    .post('/', zValidator('json', createMemberSchema), async (context) => {
      const input = context.req.valid('json');
      const member = await createMember(input);
      return context.json({ member }, 201);
    })
    .put(
      '/:id',
      zValidator('param', memberIdParamSchema),
      zValidator('json', updateMemberSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const input = context.req.valid('json');
        const updated = await patchMember(id, input);
        if (updated.kind === 'empty') return context.json({ error: 'empty-update' }, 400);
        if (updated.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ member: updated.member });
      },
    )
    .delete('/:id', zValidator('param', memberIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await removeMember(id);
      if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
      return context.json({ id, deleted: true });
    })
    .get('/:id/instruments', zValidator('param', memberIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const instruments = await getMemberInstruments(id);
      return context.json({ instruments });
    })
    .put(
      '/:id/instruments',
      zValidator('param', memberIdParamSchema),
      zValidator('json', memberInstrumentAssignmentSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const { instrumentIds } = context.req.valid('json');
        const updated = await assignInstrumentsToMember(id, instrumentIds);
        if (updated.kind === 'member-not-found') return context.json({ error: 'not-found' }, 404);
        if (updated.kind === 'instrument-not-found') {
          return context.json({ error: 'instrument-not-found' }, 400);
        }
        return context.json({ id, instrumentIds });
      },
    );
}
