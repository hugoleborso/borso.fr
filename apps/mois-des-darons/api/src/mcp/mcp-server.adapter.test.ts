/**
 * @vitest-environment node
 */

import { StreamableHTTPTransport } from '@hono/mcp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DrizzleQueryError } from 'drizzle-orm';
import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';
import { answerMcpRequest, type McpSession } from './mcp-server.adapter';
import type { ToolDefinition } from './mcp.types';

const SERVER_URL = 'http://localhost/mcp';
const REFUSAL = new CompetitionRefusalError('vote-closed');
const CRASH = new RangeError('connection reset');

function buildTool(name: string, route: string): ToolDefinition {
  return {
    name,
    audience: 'member',
    description: `Runs ${name}.`,
    route,
    inputSchema: z.object({ title: z.string().min(1) }).strict(),
    run: async () => await Promise.resolve({}),
  };
}

const TOOLS = [
  buildTool('echo', 'GET /api/echo'),
  buildTool('refuse', 'PUT /api/refuse'),
  buildTool('crash', 'POST /api/crash'),
];

const runTool: McpSession['runTool'] = async (tool, input) => {
  if (tool.name === 'refuse') throw REFUSAL;
  if (tool.name === 'crash') throw CRASH;
  return await Promise.resolve({ received: input });
};

function buildServerApp(reportFailure: McpSession['reportFailure'] = vi.fn()): Hono {
  return new Hono().post('/mcp', async (context) =>
    answerMcpRequest(context, {
      tools: TOOLS,
      siteOrigin: 'https://mois-des-darons.example',
      runTool,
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

function spyOnLines() {
  return vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
}

function readLastEvent(write: ReturnType<typeof spyOnLines>): unknown {
  const event: unknown = JSON.parse(String(write.mock.lastCall?.[0]));
  return event;
}

beforeEach(() => {
  spyOnLines();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('answerMcpRequest', () => {
  it('introduces itself and lists each tool with its compact input', async () => {
    const client = await connectClient(buildServerApp());
    const { tools } = await client.listTools();
    expect(client.getServerVersion()?.websiteUrl).toBe('https://mois-des-darons.example/');
    expect(Object.keys(client.getServerCapabilities() ?? {})).toEqual(['tools']);
    expect(tools.map((tool) => tool.name)).toEqual(['echo', 'refuse', 'crash']);
    expect(tools[0]).toEqual({
      name: 'echo',
      description: 'Runs echo.',
      inputSchema: {
        type: 'object',
        properties: { title: { type: 'string', minLength: 1 } },
        required: ['title'],
      },
    });
  });

  it('answers the body of the tool, and logs its route but never its name', async () => {
    const write = spyOnLines();
    const reportFailure = vi.fn();
    const client = await connectClient(buildServerApp(reportFailure));
    const reply = await client.callTool({ name: 'echo', arguments: { title: 'Ranger' } });
    expect(reply).toEqual({ content: [{ type: 'text', text: '{"received":{"title":"Ranger"}}' }] });
    expect(readLastEvent(write)).toMatchObject({
      'mcp.tool_routes': ['GET /api/echo'],
      'mcp.tool_outcomes': ['ok'],
    });
    expect(readLastEvent(write)).not.toHaveProperty(['mcp.thrown_types']);
    expect(reportFailure).not.toHaveBeenCalled();
  });

  it.each([
    ['refuse', 'PUT /api/refuse', 'refused', 'vote-closed', REFUSAL],
    ['crash', 'POST /api/crash', 'failed', 'unexpected-failure', CRASH],
  ])(
    'answers what %s throws as an error, and hands it on',
    async (name, route, outcome, code, thrown) => {
      const write = spyOnLines();
      const reportFailure = vi.fn();
      const client = await connectClient(buildServerApp(reportFailure));
      const reply = await client.callTool({ name, arguments: { title: 'Ranger' } });
      expect(reply).toEqual({
        isError: true,
        content: [{ type: 'text', text: JSON.stringify({ error: code }) }],
      });
      expect(readLastEvent(write)).toMatchObject({
        'mcp.tool_routes': [route],
        'mcp.tool_outcomes': [outcome],
        'mcp.thrown_types': [thrown.name],
      });
      expect(reportFailure).toHaveBeenCalledExactlyOnceWith(thrown);
    },
  );

  it('logs the statement of a failed query, without its parameters', async () => {
    const write = spyOnLines();
    const app = new Hono().post('/mcp', async (context) =>
      answerMcpRequest(context, {
        tools: TOOLS,
        siteOrigin: 'https://mois-des-darons.example',
        runTool: async () =>
          await Promise.reject(new DrizzleQueryError('select $1', ['Ranger'], new Error('lost'))),
        reportFailure: vi.fn(),
      }),
    );
    const client = await connectClient(app);
    await client.callTool({ name: 'crash', arguments: { title: 'Ranger' } });
    expect(readLastEvent(write)).toMatchObject({
      'mcp.thrown_failed_queries': [expect.stringContaining('select $1')],
    });
    expect(JSON.stringify(readLastEvent(write))).not.toContain('Ranger');
  });

  it('names the field it cannot read, one it does not know included', async () => {
    const client = await connectClient(buildServerApp());
    const missing = await client.callTool({ name: 'echo', arguments: {} });
    const unknown = await client.callTool({
      name: 'echo',
      arguments: { title: 'Ranger', photo: 'garage.jpg' },
    });
    expect([missing.isError, unknown.isError]).toEqual([true, true]);
    expect(JSON.stringify(missing.content)).toContain('title');
    expect(JSON.stringify(unknown.content)).toContain('photo');
  });

  it('closes its server after each answer, so it keeps nothing between two calls', async () => {
    const close = vi.spyOn(McpServer.prototype, 'close');
    const client = await connectClient(buildServerApp());
    const closesAfterConnecting = close.mock.calls.length;
    await client.listTools();
    expect(closesAfterConnecting).toBeGreaterThan(0);
    expect(close).toHaveBeenCalledTimes(closesAfterConnecting + 1);
  });

  it('answers 202 with no body when there is nothing to send', async () => {
    vi.spyOn(StreamableHTTPTransport.prototype, 'handleRequest').mockResolvedValue(undefined);
    const response = await buildServerApp().request(SERVER_URL, { method: 'POST' });
    expect(response.status).toBe(202);
    expect(await response.text()).toBe('');
  });
});
