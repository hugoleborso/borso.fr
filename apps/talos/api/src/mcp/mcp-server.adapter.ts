import { StreamableHTTPTransport } from '@hono/mcp';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { toJsonSchemaCompat } from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import { type Implementation, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import type { Context } from 'hono';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { describeThrownValue } from '../helpers/observability/wide-event.core';
import type { ReportToolFailure, ToolActor, ToolDefinition, ToolResult } from './mcp.types';
import { compactInputSchema } from './tool-listing.core';
import {
  describeToolRefusal,
  shapeToolFailure,
  shapeToolRefusal,
  shapeToolResult,
} from './tool-result.core';

const NOTHING_TO_ANSWER_STATUS = 202;

export interface McpSession {
  readonly identity: Implementation;
  readonly tools: readonly ToolDefinition[];
  readonly actor: ToolActor;
  readonly reportFailure: ReportToolFailure;
}

function recordToolOutcome(tool: ToolDefinition, outcome: string): void {
  addWideEventFields({ 'mcp.tools': [tool.name], 'mcp.tool_outcomes': [outcome] });
}

async function runTool(
  tool: ToolDefinition,
  input: Parameters<ToolDefinition['run']>[0],
  session: McpSession,
): Promise<ToolResult> {
  try {
    const body = await tool.run(input, session.actor);
    recordToolOutcome(tool, 'ok');
    return shapeToolResult(body);
  } catch (error) {
    const refusal = describeToolRefusal(error);
    if (refusal !== null) {
      recordToolOutcome(tool, 'refused');
      return shapeToolRefusal(refusal);
    }
    addWideEventFields({
      'mcp.tools': [tool.name],
      'mcp.tool_outcomes': ['failed'],
      'mcp.failure_types': [describeThrownValue(error).type],
    });
    await session.reportFailure(error);
    return shapeToolFailure();
  }
}

function listTool(tool: ToolDefinition) {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: compactInputSchema(toJsonSchemaCompat(tool.inputSchema)),
    annotations: tool.annotations,
  };
}

// @FollowsBlueprint adapter-external-service
export function buildMcpServer(session: McpSession): McpServer {
  const server = new McpServer(session.identity);
  for (const tool of session.tools) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
      },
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
