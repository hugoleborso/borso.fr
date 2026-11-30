import type { Context } from 'hono';
import type { z } from 'zod';
import { reportUnhandledError } from '../helpers/observability/error-reporting.adapter';
import { readOAuthIssuer } from '../oauth/oauth.environment';
import { answerMcpRequest, type McpSession } from './mcp-server.adapter';
import type { ReportToolFailure, ToolDefinition } from './mcp.types';
import { describeServerIdentity } from './server-identity.core';

type ToolSession = Omit<McpSession, 'identity'>;

export type { ToolDefinition } from './mcp.types';

export const reportToolFailureToErrorTracking: ReportToolFailure = reportUnhandledError;

export const READ_ONLY_TOOL = { readOnlyHint: true } as const;
export const ADDITIVE_WRITE_TOOL = { readOnlyHint: false, destructiveHint: false } as const;
export const DESTRUCTIVE_TOOL = { readOnlyHint: false, destructiveHint: true } as const;

// @FollowsBlueprint service-passthrough
export function defineTool<Schema extends z.ZodObject>(
  definition: ToolDefinition<Schema>,
): ToolDefinition<Schema> {
  return definition;
}

export async function answerToolRequest(context: Context, session: ToolSession): Promise<Response> {
  return await answerMcpRequest(context, {
    ...session,
    identity: describeServerIdentity(readOAuthIssuer()),
  });
}
