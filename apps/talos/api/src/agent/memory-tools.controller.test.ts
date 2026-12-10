import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { count } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { requestJson, TEST_SECRETS } from '../../../test/app-utils';
import {
  type AssistantHarness,
  buildAssistantHarness,
  callTool,
  openAssistant,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { seedMemoryInDatabase, writeMemory } from '../../../test/memory-fixture';
import { getDatabase } from '../database/client';
import { memoryEventTable } from '../memory/memory-records.schema';
import { serializeCompactly } from '../mcp/tool-result.core';

const AGENT_HEADERS = { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` };
const ALICE = 'second-brain/personnes/alice-martin';
const CONTEXT_STAMP = /\(\d{4}-\d{2}-\d{2}T[\d:.]+Z\)/;

function withoutContextStamp(body: unknown): unknown {
  return JSON.parse(JSON.stringify(body).replace(CONTEXT_STAMP, '(stamp)'));
}

async function readRoute(harness: AssistantHarness, path: string): Promise<unknown> {
  const response = await requestJson(harness.app, path, { headers: AGENT_HEADERS });
  const body: unknown = JSON.parse(serializeCompactly(await response.json()));
  return body;
}

async function countEvents(): Promise<number> {
  const rows = await getDatabase().select({ events: count() }).from(memoryEventTable);
  return rows[0]?.events ?? 0;
}

async function writeDocuments(documents: Readonly<Record<string, string>>): Promise<void> {
  await writeMemory(
    Object.entries(documents).map(([slug, content]) => ({ op: 'document.write', slug, content })),
    `documents-${String(Math.random())}`,
  );
}

// @FollowsBlueprint test-back-e2e
describe('memory read tools (back-e2e)', () => {
  useAssistantEnvironment();

  let harness: AssistantHarness;
  let assistant: Client;

  beforeEach(async () => {
    harness = buildAssistantHarness();
    await seedMemoryInDatabase();
    assistant = await openAssistant(harness);
  });

  it('answers what each reading route of the agent answers', async () => {
    const readings: readonly [string, Record<string, unknown>, string][] = [
      ['read_page', { slug: ALICE }, `/api/agent/page?slug=${ALICE}`],
      ['search_memory', { query: 'Alice', limit: 5 }, '/api/agent/search?q=Alice&limit=5'],
      ['read_state', { key: 'last_scan' }, '/api/agent/state?key=last_scan'],
    ];
    for (const [tool, toolArguments, path] of readings) {
      const reply = await callTool(assistant, tool, toolArguments);
      expect({ tool, isError: reply.isError, body: withoutContextStamp(reply.body) }).toEqual({
        tool,
        isError: false,
        body: withoutContextStamp(await readRoute(harness, path)),
      });
    }
    const sql = await callTool(assistant, 'query_memory_sql', {
      query: 'SELECT slug FROM memory_entity ORDER BY slug LIMIT 2',
    });
    expect(sql.body).toMatchObject({ columns: ['slug'] });
  });

  it('reads a document, and refuses an unknown one with its code', async () => {
    await writeDocuments({ 'preferences/redaction': 'Phrases courtes.' });

    expect(await callTool(assistant, 'read_document', { slug: 'preferences/redaction' })).toEqual({
      isError: false,
      body: { slug: 'preferences/redaction', content: 'Phrases courtes.', contentType: 'markdown' },
    });
    expect((await callTool(assistant, 'read_document', { slug: 'absent' })).body).toMatchObject({
      error: 'memory-not-found',
    });
  });

  it('activates Talos with the voice rules, the closest people and what loads on demand, and never loads a skill', async () => {
    await writeDocuments({
      'talos/vocal': 'Réponds en deux phrases.',
      'talos/regles': 'CORPS-DES-REGLES',
      'preferences/redaction': 'CORPS-DE-LA-PREFERENCE',
      'talos/skills/brief': '# Écrire le brief\nCORPS-DU-SKILL',
    });
    const eventsBefore = await countEvents();

    const activation = await callTool(assistant, 'activate_talos');

    expect(activation.isError).toBe(false);
    expect(activation.body).toMatchObject({
      documents: [{ slug: 'talos/vocal', content: 'Réponds en deux phrases.' }],
      closePeople: [`Alice Martin (p4, ${ALICE}) : Cheffe de projet chez Acme`],
      loadable: expect.arrayContaining([
        { what: 'Todo', tool: 'get_startup_context', input: { section: 'personal_todos' } },
        { what: 'talos/regles', tool: 'read_document', input: { slug: 'talos/regles' } },
        {
          what: 'preferences/redaction',
          tool: 'read_document',
          input: { slug: 'preferences/redaction' },
        },
        { what: 'skills', tool: 'list_skills' },
      ]),
    });
    for (const body of ['CORPS-DU-SKILL', 'CORPS-DES-REGLES', 'CORPS-DE-LA-PREFERENCE']) {
      expect(JSON.stringify(activation.body)).not.toContain(body);
    }
    expect(await countEvents()).toBe(eventsBefore);
  });

  it('loads one section of the startup context, todos with their ids, and refuses an unknown section', async () => {
    const todo = await callTool(assistant, 'add_todo', { text: 'Appeler Alice' });
    const { id } = z.object({ id: z.string() }).parse(todo.body);

    expect(await callTool(assistant, 'get_startup_context', { section: 'personal_todos' })).toEqual(
      {
        isError: false,
        body: { markdown: expect.stringContaining(`- Appeler Alice (id ${id})`) },
      },
    );
    expect(
      (await callTool(assistant, 'get_startup_context', { section: 'focus' })).body,
    ).toMatchObject({ markdown: expect.stringMatching(/^## Focus\n/) });
    expect((await callTool(assistant, 'get_startup_context', { section: 'index' })).isError).toBe(
      true,
    );
  });

  it('reads the week and the sources from their stored states', async () => {
    await writeMemory(
      [
        { op: 'state.set', key: 'semaine', value: { markdown: '- **Lun 30** · daily' } },
        { op: 'state.set', key: 'cursors', value: { gmail: '2026-11-30' } },
        { op: 'state.set', key: 'last_scan', value: { par: 'brief' } },
      ],
      'week-and-sources',
    );

    expect((await callTool(assistant, 'get_startup_context', { section: 'week' })).body).toEqual({
      markdown: '## Semaine\n\n- **Lun 30** · daily\n',
    });
    expect((await callTool(assistant, 'get_startup_context', { section: 'sources' })).body).toEqual(
      {
        markdown:
          '## État des sources\n\n- curseurs : {"gmail":"2026-11-30"}\n- dernier scan : {"par":"brief"}\n',
      },
    );
  });

  it('lists the skills by name with their first line, and loads one on demand', async () => {
    await writeDocuments({
      'talos/skills/trier-mails': '\n## Trier les mails\nCorps',
      'talos/skills/brief': '# Écrire le brief\nCorps du brief',
    });

    expect(await callTool(assistant, 'list_skills')).toEqual({
      isError: false,
      body: {
        items: [
          { name: 'brief', description: 'Écrire le brief' },
          { name: 'trier-mails', description: 'Trier les mails' },
        ],
      },
    });
    expect((await callTool(assistant, 'get_skill', { name: 'brief' })).body).toMatchObject({
      slug: 'talos/skills/brief',
      content: '# Écrire le brief\nCorps du brief',
    });
    expect((await callTool(assistant, 'get_skill', { name: 'absent' })).body).toMatchObject({
      error: 'memory-not-found',
    });
  });

  it('reads an empty friction log before the first friction, and the log after it', async () => {
    expect(await callTool(assistant, 'list_frictions')).toEqual({ isError: false, body: {} });

    await callTool(assistant, 'add_friction', {
      what: 'coupure',
      cause: 'réseau',
      culprit: 'train',
    });

    const listed = await callTool(assistant, 'list_frictions');
    expect(listed.body).toEqual({
      content: expect.stringMatching(
        /^- \d{4}-\d{2}-\d{2} \| coupure \| réseau \| en cause : train\n$/,
      ),
    });
  });
});
