import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import type { Context } from 'hono';
import type { z } from 'zod';
import { readAccountOrigins } from '../accounts/accounts.environment';
import { getMemberId } from '../accounts/member-session.middleware';
import { reportUnexpectedFailure } from '../helpers/observability/error-reporting.adapter';
import { assertIsAdmin } from '../members/members.service';
import { answerMcpRequest } from './mcp-server.adapter';
import type { ToolActor, ToolDefinition, ToolInput } from './mcp.types';

// @FollowsBlueprint service-passthrough
export function defineTool<Schema extends z.ZodObject>(
  definition: ToolDefinition<Schema>,
): ToolDefinition<Schema> {
  return definition;
}

async function runToolAs(
  actor: ToolActor,
  tool: ToolDefinition,
  input: ToolInput,
): Promise<object> {
  const isAdminTool = tool.audience === 'admin';
  addWideEventFields({ 'mcp.tool_audiences': [tool.audience] });
  if (isAdminTool) await assertIsAdmin(actor.viewerId);
  return await tool.run(input, actor);
}

export async function answerToolRequest(
  context: Context,
  tools: readonly ToolDefinition[],
  now: Date,
): Promise<Response> {
  const actor: ToolActor = { viewerId: getMemberId(context), now };
  return await answerMcpRequest(context, {
    tools,
    siteOrigin: readAccountOrigins().siteOrigin,
    runTool: async (tool, input) => await runToolAs(actor, tool, input),
    reportFailure: reportUnexpectedFailure,
  });
}
