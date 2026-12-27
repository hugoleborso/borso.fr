import { z } from 'zod';
import { computeFreeSlots, defineTool } from './free-slots.service';

// @FollowsBlueprint controller-dispatch
export const FREE_SLOT_TOOLS = [
  defineTool({
    name: 'list_free_slots',
    description:
      "List spans of 2+ hours in the next 28 days (weekday evenings, weekends from 10:00, Paris time) when no member's calendar feed is busy.",
    routes: ['GET /api/free-slots'],
    inputSchema: z.object({}),
    run: async (_input, actor) => ({ kind: 'answered', body: await computeFreeSlots(actor.now) }),
  }),
];
