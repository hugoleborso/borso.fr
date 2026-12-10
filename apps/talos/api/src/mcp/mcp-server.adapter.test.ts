/**
 * @vitest-environment node
 */

import { StreamableHTTPTransport } from '@hono/mcp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { TalosError } from '../helpers/errors/talos-error.types';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import { answerMcpRequest } from './mcp-server.adapter';
import type { ToolActor, ToolDefinition } from './mcp.types';

const SERVER_URL = 'http://localhost/mcp';
const ACTOR: ToolActor = { now: new Date('2026-11-29T10:00:00.000Z') };
const echoInputSchema = z.object({ title: z.string().min(1) });

const ECHO_TOOL: ToolDefinition<typeof echoInputSchema> = {
  name: 'echo_title',
  description: 'Answers the title it was given.',
  inputSchema: echoInputSchema,
  annotations: { readOnlyHint: true },
  run: async ({ title }, actor) =>
    await Promise.resolve({ title, now: actor.now.toISOString(), note: null }),
};
const REFUSING_TOOL: ToolDefinition = {
  name: 'refuse',
  description: 'Always refuses.',
  inputSchema: z.object({}),
  annotations: { readOnlyHint: false, destructiveHint: true },
  run: async () => await Promise.reject(new TalosError('routine-run-not-found')),
};
const THROWING_TOOL: ToolDefinition = {
  name: 'explode',
  description: 'Always throws.',
  inputSchema: z.object({}),
  annotations: { readOnlyHint: true },
  run: async () => await Promise.reject(new RangeError('database went away')),
};

function buildServerApp(reportFailure: (error: unknown) => Promise<void>): Hono {
  return new Hono().post('/mcp', async (context) =>
    answerMcpRequest(context, {
      identity: { name: 'talos', title: 'Talos', version: '1.0.0' },
      tools: [ECHO_TOOL, REFUSING_TOOL, THROWING_TOOL],
      actor: ACTOR,
      reportFailure,
    }),
  );
}

async function connectClient(app: Hono): Promise<Client> {
  const client = new Client({ name: 'adapter-test', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(SERVER_URL), {
      fetch: async (url, init) =>
        await runInWideEvent({}, async () => await app.request(url.toString(), init)),
    }),
  );
  return client;
}

function readWrittenEvents(write: { mock: { calls: unknown[][] } }): unknown[] {
  return write.mock.calls.map(([line]) => {
    const event: unknown = typeof line === 'string' ? JSON.parse(line) : null;
    return event;
  });
}

function buildReporter() {
  return vi.fn<(error: unknown) => Promise<void>>(async () => {
    await Promise.resolve();
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('answerMcpRequest', () => {
  it('lists every tool with its compacted input schema and its annotations, tools only', async () => {
    const client = await connectClient(buildServerApp(buildReporter()));

    const { tools } = await client.listTools();

    expect(tools.map((tool) => [tool.name, tool.annotations])).toEqual([
      ['echo_title', { readOnlyHint: true }],
      ['refuse', { readOnlyHint: false, destructiveHint: true }],
      ['explode', { readOnlyHint: true }],
    ]);
    expect(tools[0]?.inputSchema).toEqual({
      type: 'object',
      properties: { title: { type: 'string', minLength: 1 } },
      required: ['title'],
    });
    expect(Object.keys(client.getServerCapabilities() ?? {})).toEqual(['tools']);
  });

  it('runs a tool as the actor and answers its body as compact JSON text', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const client = await connectClient(buildServerApp(buildReporter()));

    const echoed = await client.callTool({ name: 'echo_title', arguments: { title: 'Brief' } });

    expect(echoed).toEqual({
      content: [{ type: 'text', text: '{"title":"Brief","now":"2026-11-29T10:00:00.000Z"}' }],
    });
    expect(readWrittenEvents(write)).toContainEqual(
      expect.objectContaining({ 'mcp.tools': ['echo_title'], 'mcp.tool_outcomes': ['ok'] }),
    );
  });

  it('answers a Talos refusal as a tool error carrying its code, never reported', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const reportFailure = buildReporter();
    const client = await connectClient(buildServerApp(reportFailure));

    const refusal = await client.callTool({ name: 'refuse', arguments: {} });

    expect(refusal).toEqual({
      isError: true,
      content: [
        {
          type: 'text',
          text: '{"error":"routine-run-not-found","message":"Session introuvable."}',
        },
      ],
    });
    expect(reportFailure).not.toHaveBeenCalled();
    expect(readWrittenEvents(write)).toContainEqual(
      expect.objectContaining({ 'mcp.tools': ['refuse'], 'mcp.tool_outcomes': ['refused'] }),
    );
  });

  it('reports a thrown tool and answers an internal error', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const reportFailure = buildReporter();
    const client = await connectClient(buildServerApp(reportFailure));

    const failure = await client.callTool({ name: 'explode', arguments: {} });

    expect(failure).toEqual({
      isError: true,
      content: [{ type: 'text', text: '{"error":"internal-error"}' }],
    });
    expect(reportFailure).toHaveBeenCalledExactlyOnceWith(expect.any(RangeError));
    expect(readWrittenEvents(write)).toContainEqual(
      expect.objectContaining({
        'mcp.tools': ['explode'],
        'mcp.tool_outcomes': ['failed'],
        'mcp.failure_types': ['RangeError'],
      }),
    );
  });

  it('answers an argument the schema refuses with an error naming the field', async () => {
    const client = await connectClient(buildServerApp(buildReporter()));

    const schemaRefusal = await client.callTool({ name: 'echo_title', arguments: {} });

    expect(schemaRefusal.isError).toBe(true);
    expect(JSON.stringify(schemaRefusal.content)).toContain('title');
  });

  it('closes the per-request server once the answer is written, keeping no state between calls', async () => {
    const close = vi.spyOn(McpServer.prototype, 'close');
    const client = await connectClient(buildServerApp(buildReporter()));
    const closesAfterConnecting = close.mock.calls.length;

    await client.listTools();

    expect(closesAfterConnecting).toBeGreaterThan(0);
    expect(close).toHaveBeenCalledTimes(closesAfterConnecting + 1);
  });

  it('answers 202 with no body when the transport has nothing to send', async () => {
    vi.spyOn(StreamableHTTPTransport.prototype, 'handleRequest').mockResolvedValue(undefined);
    const app = buildServerApp(buildReporter());

    const response = await app.request(SERVER_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    });

    expect(response.status).toBe(202);
    expect(await response.text()).toBe('');
  });
});
