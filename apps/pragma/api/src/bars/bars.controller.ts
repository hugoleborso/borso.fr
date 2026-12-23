import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireMemberSession } from '../auth/member-session.middleware';
import {
  barCreateSchema,
  barIdParamSchema,
  barSearchQuerySchema,
  barUpdateSchema,
} from './bars.schema';
import {
  createBar,
  searchBarsInPlaces,
  getBarById,
  getBarsSortedByName,
  patchBar,
  removeBar,
} from './bars.service';

// @FollowsBlueprint controller-dispatch
export function buildBarsRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/', async (context) => {
      const bars = await getBarsSortedByName();
      return context.json({ bars });
    })
    .get('/search', zValidator('query', barSearchQuerySchema), async (context) => {
      const { query } = context.req.valid('query');
      const outcome = await searchBarsInPlaces(query);
      if (outcome.kind === 'unavailable') return context.json({ error: 'search-unavailable' }, 502);
      return context.json({ hits: outcome.hits });
    })
    .get('/:id', zValidator('param', barIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const bar = await getBarById(id);
      if (bar === null) return context.json({ error: 'not-found' }, 404);
      return context.json({ bar });
    })
    .post('/', zValidator('json', barCreateSchema), async (context) => {
      const input = context.req.valid('json');
      const outcome = await createBar(input);
      if (outcome.kind === 'assignee-not-found')
        return context.json({ error: 'assignee-not-found' }, 400);
      return context.json({ bar: outcome.bar }, 201);
    })
    .put(
      '/:id',
      zValidator('param', barIdParamSchema),
      zValidator('json', barUpdateSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const input = context.req.valid('json');
        const updatedBar = await patchBar(id, input);
        if (updatedBar.kind === 'empty') return context.json({ error: 'empty-update' }, 400);
        if (updatedBar.kind === 'assignee-not-found')
          return context.json({ error: 'assignee-not-found' }, 400);
        if (updatedBar.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ bar: updatedBar.bar });
      },
    )
    .delete('/:id', zValidator('param', barIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await removeBar(id);
      if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
      return context.json({ id, deleted: true });
    });
}
