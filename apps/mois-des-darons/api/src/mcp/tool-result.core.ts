import { isCompetitionRefusal } from '../helpers/errors/competition-refusal.types';
import { selectErrorResponse } from '../helpers/errors/error-response.core';
import type { ToolResult } from './mcp.types';

export type ToolOutcome = 'ok' | 'refused' | 'failed';

function dropNullFields(_key: string, value: unknown): unknown {
  return value === null ? undefined : value;
}

function writeText(body: object): ToolResult['content'] {
  return [{ type: 'text', text: JSON.stringify(body, dropNullFields) }];
}

export function shapeToolAnswer(body: object): ToolResult {
  return { content: writeText(body) };
}

export function shapeToolError(thrown: unknown): ToolResult {
  return { isError: true, content: writeText(selectErrorResponse(thrown).body) };
}

// @FollowsBlueprint core-decision
export function selectThrownOutcome(thrown: unknown): ToolOutcome {
  return isCompetitionRefusal(thrown) ? 'refused' : 'failed';
}
