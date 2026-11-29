import { followSessionInputSchema, startSessionInputSchema } from './routine.schema';
import {
  defineTool,
  DESTRUCTIVE_TOOL,
  followClaudeCodeSession,
  launchMessageRun,
  READ_ONLY_TOOL,
  type ToolDefinition,
} from './routine.service';

// @FollowsBlueprint controller-dispatch
export const CLAUDE_CODE_SESSION_TOOLS: readonly ToolDefinition[] = [
  defineTool({
    name: 'start_claude_code_session',
    description:
      'Use it when the owner asks for work only a Claude Code session can do, passing his instruction; when it ends, the routine writes its result to the state key mcp-runs.<id>. Returns the id and the session address, which get_claude_code_session follows.',
    inputSchema: startSessionInputSchema,
    annotations: DESTRUCTIVE_TOOL,
    run: async ({ instruction }, actor) => await launchMessageRun(instruction, actor.now),
  }),
  defineTool({
    name: 'get_claude_code_session',
    description:
      'Use it to follow a session start_claude_code_session started, by its id. Returns its address, when it started and its status, running until the routine writes mcp-runs.<id>.',
    inputSchema: followSessionInputSchema,
    annotations: READ_ONLY_TOOL,
    run: async ({ id }) => await followClaudeCodeSession(id),
  }),
];
