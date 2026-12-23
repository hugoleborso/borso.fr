import { standingsToolInputSchema } from './standings.schema';
import { defineTool, getStandingsForTool } from './standings.service';

// @FollowsBlueprint controller-dispatch
export const STANDINGS_TOOLS = [
  defineTool({
    name: 'get_standings',
    audience: 'member',
    description:
      "The ranking, each member's points beside their own goal, the members `waiting` with a goal and no success yet, and the records of the month. With `race`, also the cumulative points of each member at the end of each day.",
    route: 'GET /api/standings',
    inputSchema: standingsToolInputSchema,
    run: async ({ race }, actor) => await getStandingsForTool(race, actor),
  }),
];
