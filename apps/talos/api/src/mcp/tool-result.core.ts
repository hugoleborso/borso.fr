import { isTalosError, TALOS_ERRORS } from '../helpers/errors/talos-error.types';
import type { ToolRefusal, ToolResult } from './mcp.types';

const INTERNAL_ERROR = { error: 'internal-error' };

function isBlankValue(value: unknown): boolean {
  return value === null || value === '';
}

function dropBlankFields(this: unknown, key: string, value: unknown): unknown {
  const isObjectField = key !== '' && !Array.isArray(this);
  if (isObjectField && isBlankValue(value)) return undefined;
  return value;
}

export function serializeCompactly(body: unknown): string {
  return JSON.stringify(body, dropBlankFields);
}

function answerText(body: unknown): ToolResult['content'] {
  return [{ type: 'text', text: serializeCompactly(body) }];
}

// @FollowsBlueprint core-decision
export function shapeToolResult(body: unknown): ToolResult {
  return { content: answerText(body) };
}

export function shapeToolRefusal(refusal: ToolRefusal): ToolResult {
  return { isError: true, content: answerText(refusal) };
}

export function shapeToolFailure(): ToolResult {
  return { isError: true, content: answerText(INTERNAL_ERROR) };
}

export function describeToolRefusal(error: unknown): ToolRefusal | null {
  if (!isTalosError(error)) return null;
  return {
    ...error.detail.extra,
    error: error.code,
    message: error.detail.message ?? TALOS_ERRORS[error.code].message,
  };
}
