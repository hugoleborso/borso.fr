import type { z } from 'zod';

export interface ToolActor {
  readonly viewerId: string;
  readonly now: Date;
}

// @FollowsBlueprint domain-types-module
export interface ToolDefinition<Schema extends z.ZodObject = z.ZodObject> {
  readonly name: string;
  readonly audience: 'member' | 'admin';
  readonly description: string;
  readonly route: string;
  readonly inputSchema: Schema;
  run(input: z.output<Schema>, actor: ToolActor): Promise<object>;
}

export type ToolInput = Parameters<ToolDefinition['run']>[0];

export interface ToolTextContent {
  readonly type: 'text';
  readonly text: string;
}

export interface ToolResult {
  readonly content: ToolTextContent[];
  readonly isError?: boolean;
}
