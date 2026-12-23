import {
  successDeclarationToolInputSchema,
  successListToolInputSchema,
  successRefusalToolInputSchema,
} from './successes.schema';
import {
  declareSuccessForTool,
  defineTool,
  listSuccessesForTool,
  refuseSuccessForTool,
} from './successes.service';

// @FollowsBlueprint controller-dispatch
export const SUCCESS_TOOLS = [
  defineTool({
    name: 'list_successes',
    audience: 'member',
    description:
      'The feed of successes, newest first: who, which task, points, when, whether a photo exists, whether it was refused. `count` and `skip` page through `total`.',
    route: 'GET /api/successes',
    inputSchema: successListToolInputSchema,
    run: async (page, actor) => await listSuccessesForTool(page, actor),
  }),
  defineTool({
    name: 'declare_success',
    audience: 'member',
    description:
      'Declare that the member did an adopted task (its id or exact title) today. It counts at once and only an admin can undo it. In January 2027 only. A success with a photo is declared in the app instead.',
    route: 'POST /api/successes',
    inputSchema: successDeclarationToolInputSchema,
    run: async ({ task }, actor) => await declareSuccessForTool(task, actor),
  }),
  defineTool({
    name: 'refuse_success',
    audience: 'admin',
    description:
      'Admins only. Refuse a success by its id from list_successes, with a `reason` its author reads. The points leave at once and it cannot be undone, so confirm with the user first.',
    route: 'POST /api/successes/:id/refusal',
    inputSchema: successRefusalToolInputSchema,
    run: async ({ success, reason }, actor) => await refuseSuccessForTool(success, reason, actor),
  }),
];
