import { describeThrownValue, listKnownTexts } from '@borso/shared/observability/thrown-value';
import { StreamableHTTPTransport } from '@hono/mcp';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { toJsonSchemaCompat } from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import { ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { Context } from 'hono';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import type { ToolDefinition, ToolInput, ToolResult } from './mcp.types';
import { describeServerIdentity } from './server-identity.core';
import { compactInputSchema } from './tool-listing.core';
import {
  selectThrownOutcome,
  shapeToolAnswer,
  shapeToolError,
  type ToolOutcome,
} from './tool-result.core';

const NOTHING_TO_ANSWER_STATUS = 202;

export interface McpSession {
  readonly tools: readonly ToolDefinition[];
  readonly siteOrigin: string;
  readonly runTool: (tool: ToolDefinition, input: ToolInput) => Promise<object>;
  readonly reportFailure: (failure: unknown) => void;
}

function recordToolRun(tool: ToolDefinition, outcome: ToolOutcome): void {
  addWideEventFields({ 'mcp.tool_routes': [tool.route], 'mcp.tool_outcomes': [outcome] });
}

async function answerTool(
  tool: ToolDefinition,
  input: ToolInput,
  session: McpSession,
): Promise<ToolResult> {
  try {
    const body = await session.runTool(tool, input);
    recordToolRun(tool, 'ok');
    return shapeToolAnswer(body);
  } catch (error) {
    recordToolRun(tool, selectThrownOutcome(error));
    const failure = describeThrownValue(error);
    addWideEventFields({
      'mcp.thrown_types': [failure.type],
      'mcp.thrown_codes': listKnownTexts(failure.code),
      'mcp.thrown_failed_queries': listKnownTexts(failure.failedQuery),
      'mcp.thrown_stacks': listKnownTexts(failure.stack),
    });
    session.reportFailure(error);
    return shapeToolError(error);
  }
}

function listTool(tool: ToolDefinition) {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: compactInputSchema(toJsonSchemaCompat(tool.inputSchema)),
  };
}

function buildMcpServer(session: McpSession): McpServer {
  const server = new McpServer(describeServerIdentity(session.siteOrigin));
  for (const tool of session.tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.inputSchema },
      async (input) => ({ ...(await answerTool(tool, input, session)) }),
    );
  }
  server.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: session.tools.map(listTool),
  }));
  return server;
}

// @FollowsBlueprint adapter-external-service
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
