import { goalChangeSchema, meToolInputSchema } from './me.schema';
import { changeGoal, defineTool, readMeForTool } from './me.service';

// @FollowsBlueprint controller-dispatch
export const ME_TOOLS = [
  defineTool({
    name: 'get_me',
    audience: 'member',
    description:
      'The member you act for: pseudo, points, goal (absent until they pick one), whether they are an admin, and the phase of the competition (before, running, over).',
    route: 'GET /api/me',
    inputSchema: meToolInputSchema,
    run: async (_input, actor) => await readMeForTool(actor.viewerId, actor.now),
  }),
  defineTool({
    name: 'set_goal',
    audience: 'member',
    description:
      "Set or change the member's own points goal. From 1 January 2027 Paris time a goal is locked, and only a member who has none yet can still set it, once.",
    route: 'PUT /api/me/goal',
    inputSchema: goalChangeSchema,
    run: async ({ goalPoints }, actor) => {
      const member = await changeGoal(actor.viewerId, goalPoints, actor.now);
      return { goalPoints: member.goalPoints };
    },
  }),
];
