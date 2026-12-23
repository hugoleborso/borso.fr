import { toJsonSchemaCompat } from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { ASSISTANT_TOOLS } from './mcp.controller';
import { compareRoutesWithTools, TOOL_EXCLUSIONS } from './tool-coverage.core';

const TOOLS_MAX = 11;

function readCoverage() {
  return compareRoutesWithTools(
    createApp().routes,
    ASSISTANT_TOOLS.map((tool) => tool.route),
    Object.keys(TOOL_EXCLUSIONS),
  );
}

// @FollowsBlueprint test-back-e2e
describe('the tools beside the routes', () => {
  it('leave no route without a tool or a written reason to have none', () => {
    expect(readCoverage().routesWithoutTool).toEqual([]);
    expect(Object.values(TOOL_EXCLUSIONS).filter((reason) => reason === '')).toEqual([]);
  });

  it('each match a route the application serves', () => {
    expect(readCoverage().toolsWithoutRoute).toEqual([]);
  });

  it('keep no reason for a route that is gone', () => {
    expect(readCoverage().staleExclusions).toEqual([]);
  });

  it('stay within the number the budget was set for', () => {
    expect(ASSISTANT_TOOLS.length).toBeLessThanOrEqual(TOOLS_MAX);
    expect(new Set(ASSISTANT_TOOLS.map((tool) => tool.name)).size).toBe(ASSISTANT_TOOLS.length);
  });

  it('refuse any field they do not read', () => {
    const open = ASSISTANT_TOOLS.filter(
      (tool) => toJsonSchemaCompat(tool.inputSchema).additionalProperties !== false,
    );
    expect(open.map((tool) => tool.name)).toEqual([]);
  });
});
