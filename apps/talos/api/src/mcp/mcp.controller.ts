import { Hono } from 'hono';
import { MEMORY_READ_TOOLS } from '../agent/memory-tools.controller';
import { MEMORY_WRITE_TOOLS } from '../agent/memory-write-tools.controller';
import { requireAssistantGrant } from '../oauth/bearer-grant.middleware';
import { CLAUDE_CODE_SESSION_TOOLS } from '../routine/routine-tools.controller';
import {
  answerToolRequest,
  reportToolFailureToErrorTracking,
  type ToolDefinition,
} from './mcp.service';
import type { ReportToolFailure } from './mcp.types';

const METHOD_NOT_ALLOWED_STATUS = 405;
const STATELESS_METHODS_REFUSED = ['GET', 'DELETE'];
const ALLOWED_METHODS_HEADER = { Allow: 'POST' };

export const ASSISTANT_TOOLS: readonly ToolDefinition[] = [
  ...MEMORY_READ_TOOLS,
  ...MEMORY_WRITE_TOOLS,
  ...CLAUDE_CODE_SESSION_TOOLS,
];

export interface BuildMcpRouterOptions {
  readonly clock?: () => Date;
  readonly reportFailure?: ReportToolFailure;
}

// @FollowsBlueprint controller-dispatch
export function buildMcpRouter(options: BuildMcpRouterOptions = {}) {
  const clock = options.clock ?? (() => new Date());
  const reportFailure = options.reportFailure ?? reportToolFailureToErrorTracking;
  return new Hono()
    .post('/', requireAssistantGrant(clock), async (context) =>
      answerToolRequest(context, {
        tools: ASSISTANT_TOOLS,
        actor: { now: clock() },
        reportFailure,
      }),
    )
    .on(STATELESS_METHODS_REFUSED, '/', (context) =>
      context.json(
        { error: 'method-not-allowed' },
        METHOD_NOT_ALLOWED_STATUS,
        ALLOWED_METHODS_HEADER,
      ),
    );
}
