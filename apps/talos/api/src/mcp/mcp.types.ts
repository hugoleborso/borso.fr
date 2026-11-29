import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import type { z } from 'zod';

// @FollowsBlueprint domain-types-module
export interface ToolActor {
  readonly now: Date;
}

export interface ToolRefusal {
  readonly error: string;
  readonly message: string;
  readonly [detail: string]: unknown;
}

export interface ToolDefinition<Schema extends z.ZodObject = z.ZodObject> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Schema;
  readonly annotations: ToolAnnotations;
  run(input: z.output<Schema>, actor: ToolActor): Promise<unknown>;
}

export interface ToolTextContent {
  readonly type: 'text';
  readonly text: string;
}

export interface ToolResult {
  readonly content: ToolTextContent[];
  readonly isError?: boolean;
}

export type ReportToolFailure = (error: unknown) => Promise<void>;
