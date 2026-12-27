import { describeThrownValue, listKnownTexts } from '@borso/shared/observability/thrown-value';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { StreamableHTTPTransport } from '@hono/mcp';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { toJsonSchemaCompat } from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import { ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { Context } from 'hono';
import type { TaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import type { ToolActor, ToolAnswer, ToolDefinition, ToolResult } from './mcp.types';
import {
  describeChangeConflict,
  selectFailureCode,
  selectThrownRefusal,
  selectToolOutcome,
  shapeToolFailure,
  shapeToolResult,
} from './tool-result.core';
import { compactInputSchema } from './tool-listing.core';
import { describeServerIdentity } from './server-identity.core';

const TOOL_FAILURE = 'McpToolFailed';
const TOOL_CALLED_EVENT = 'mcp_tool_called';
const NOTHING_TO_ANSWER_STATUS = 202;

export interface McpSession {
  readonly tools: readonly ToolDefinition[];
  readonly actor: ToolActor;
  readonly siteOrigin: string;
  readonly reportFailure: (failure: TaggedFailure) => void;
  readonly onToolRan?: (tool: ToolDefinition) => void;
}

function answerTool(tool: ToolDefinition, answer: ToolAnswer): ToolResult {
  const outcome = selectToolOutcome(answer);
  recordProductEvent({ event: TOOL_CALLED_EVENT, tool: tool.name, outcome });
  addWideEventFields({ 'mcp.tools': [tool.name], 'mcp.tool_outcomes': [outcome] });
  return shapeToolResult(answer);
}

async function runTool(
  tool: ToolDefinition,
  input: Parameters<ToolDefinition['run']>[0],
  session: McpSession,
): Promise<ToolResult> {
  try {
    return answerTool(tool, await tool.run(input, session.actor));
  } catch (error) {
    const refusal = selectThrownRefusal(error);
    if (refusal !== null) {
      addWideEventFields(describeChangeConflict(error));
      return answerTool(tool, refusal);
    }
    const failure = describeThrownValue(error);
    addWideEventFields({
      'mcp.tools': [tool.name],
      'mcp.tool_outcomes': ['failed'],
      'mcp.failure_types': [failure.type],
      'mcp.failure_codes': listKnownTexts(failure.code),
      'mcp.failure_stacks': listKnownTexts(failure.stack),
    });
    session.reportFailure({
      name: TOOL_FAILURE,
      tags: { 'mcp.tool': tool.name, 'mcp.code': selectFailureCode(error) },
    });
    recordProductEvent({ event: TOOL_CALLED_EVENT, tool: tool.name, outcome: 'failed' });
    return shapeToolFailure();
  } finally {
    session.onToolRan?.(tool);
  }
}

function listTool(tool: ToolDefinition) {
  const inputSchema = toJsonSchemaCompat(tool.inputSchema);
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: compactInputSchema(inputSchema),
  };
}

// @FollowsBlueprint adapter-external-service
export function buildMcpServer(session: McpSession): McpServer {
  const server = new McpServer(describeServerIdentity(session.siteOrigin));
  for (const tool of session.tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema },
      async (input) => ({ ...(await runTool(tool, input, session)) }),
    );
  }
  server.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: session.tools.map(listTool),
  }));
  return server;
}

export async function answerMcpRequest(context: Context, session: McpSession): Promise<Response> {
  const server = buildMcpServer(session);
  const transport = new StreamableHTTPTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    const response = await transport.handleRequest(context);
    return response ?? context.body(null, NOTHING_TO_ANSWER_STATUS);
  } finally {
    await server.close();
  }
}
