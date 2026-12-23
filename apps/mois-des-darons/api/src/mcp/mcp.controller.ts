import { Hono } from 'hono';
import { ME_TOOLS } from '../me/me-tools.controller';
import { requireBearer } from '../oauth/bearer-session.middleware';
import { STANDINGS_TOOLS } from '../standings/standings-tools.controller';
import { SUCCESS_TOOLS } from '../successes/successes-tools.controller';
import { TASK_TOOLS } from '../tasks/tasks-tools.controller';
import type { ToolDefinition } from './mcp.types';
import { answerToolRequest } from './mcp.service';

const METHOD_NOT_ALLOWED = 405;
const METHODS_THAT_NEED_A_SESSION = ['GET', 'DELETE'];
const ALLOWED_METHODS_HEADER = { Allow: 'POST' };

export const ASSISTANT_TOOLS: readonly ToolDefinition[] = [
  ...ME_TOOLS,
  ...TASK_TOOLS,
  ...SUCCESS_TOOLS,
  ...STANDINGS_TOOLS,
];

// @FollowsBlueprint controller-dispatch
export function buildMcpRouter(readNow: () => Date) {
  return new Hono()
    .post(
      '/',
      requireBearer,
      async (context) => await answerToolRequest(context, ASSISTANT_TOOLS, readNow()),
    )
    .on(METHODS_THAT_NEED_A_SESSION, '/', (context) =>
      context.json({ error: 'method-not-allowed' }, METHOD_NOT_ALLOWED, ALLOWED_METHODS_HEADER),
    );
}
