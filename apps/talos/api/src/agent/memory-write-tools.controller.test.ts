import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { requestJson, signIn } from '../../../test/app-utils';
import {
  type AssistantHarness,
  buildAssistantHarness,
  callTool,
  openAssistant,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { getDatabase } from '../database/client';
import {
  memoryEventTable,
  memoryJournalEntryTable,
  memoryTodoTable,
} from '../memory/memory-records.schema';

const LATE_EVENING_IN_PARIS = new Date('2026-11-29T23:30:00.000Z');
const PARIS_DAY = '2026-11-30';
const createdTodoSchema = z.object({ id: z.string(), status: z.literal('created') });
const draftsSchema = z.object({
  items: z.array(z.object({ slug: z.string(), status: z.string() }).loose()),
});

async function readEvents() {
  return await getDatabase().select().from(memoryEventTable);
}

// @FollowsBlueprint test-back-e2e
describe('memory write tools (back-e2e)', () => {
  useAssistantEnvironment();

  let harness: AssistantHarness;
  let assistant: Client;

  beforeEach(async () => {
    harness = buildAssistantHarness(LATE_EVENING_IN_PARIS);
    assistant = await openAssistant(harness);
  });

  it('records the events of write_changes with token_name mcp and the actor the model sends', async () => {
    const reply = await callTool(assistant, 'write_changes', {
      idempotencyKey: 'vocal-1',
      actor: 'claude-vocal',
      operations: [{ op: 'state.set', key: 'humeur', value: 'calme' }],
    });

    expect(reply).toMatchObject({ isError: false, body: { applied: 1 } });
    expect(await readEvents()).toEqual([
      expect.objectContaining({ tokenName: 'mcp', actor: 'claude-vocal', operation: 'state.set' }),
    ]);
  });

  it('answers memory-refused with the index of the operation at fault', async () => {
    const reply = await callTool(assistant, 'write_changes', {
      idempotencyKey: 'vocal-2',
      actor: 'claude-vocal',
      operations: [
        { op: 'state.set', key: 'a', value: 1 },
        { op: 'todo.add', list: 'courses', text: 'Pain' },
      ],
    });

    expect(reply).toMatchObject({
      isError: true,
      body: { error: 'memory-refused', operationIndex: 1, issues: expect.any(Array) },
    });
    expect(await readEvents()).toEqual([]);
  });

  it('appends a friction dated on the Paris day, recorded as the assistant through mcp', async () => {
    const reply = await callTool(assistant, 'add_friction', {
      what: 'le vocal coupe au milieu',
      cause: 'réseau',
      culprit: 'train',
    });

    const line = `- ${PARIS_DAY} | le vocal coupe au milieu | réseau | en cause : train`;
    expect(reply).toEqual({ isError: false, body: { status: 'created', line } });
    expect(await readEvents()).toEqual([
      expect.objectContaining({
        tokenName: 'mcp',
        actor: 'assistant',
        operation: 'document.append',
        objectId: 'etat/frictions',
        before: null,
        after: JSON.stringify({ slug: 'etat/frictions', line }),
      }),
    ]);
  });

  it('adds a todo the todo screen lists, and completes it on the Paris day', async () => {
    const added = await callTool(assistant, 'add_todo', { text: 'Appeler Alice' });
    const { id } = createdTodoSchema.parse(added.body);

    const todos = await requestJson(harness.app, '/api/todos', { cookie: await signIn() });
    expect(JSON.stringify(await todos.json())).toContain('Appeler Alice');

    expect(await callTool(assistant, 'complete_todo', { id })).toEqual({
      isError: false,
      body: { id, status: 'updated' },
    });
    const [stored] = await getDatabase()
      .select()
      .from(memoryTodoTable)
      .where(eq(memoryTodoTable.id, id));
    expect(stored).toMatchObject({ done: true, doneOn: PARIS_DAY, list: 'personal' });
  });

  it('adds a section to the journal of the Paris day', async () => {
    const reply = await callTool(assistant, 'add_journal_entry', {
      heading: 'Vocal',
      markdown: 'Bonne journée.',
    });

    expect(reply.body).toEqual({ slug: `journal/${PARIS_DAY}`, status: 'created' });
    const [journal] = await getDatabase()
      .select()
      .from(memoryJournalEntryTable)
      .where(eq(memoryJournalEntryTable.slug, `journal/${PARIS_DAY}`));
    expect(journal?.content).toContain('## Vocal\n\nBonne journée.');
  });

  it('prepares two ready drafts with one subject on one day, sending nothing', async () => {
    const draft = {
      channel: 'mail',
      recipients: 'Alice',
      subject: 'Point projet',
      body: 'Bonjour',
    };

    const first = await callTool(assistant, 'create_draft', draft);
    const second = await callTool(assistant, 'create_draft', draft);

    const slugs = [first.body, second.body].map(
      (body) => z.object({ slug: z.string(), status: z.literal('created') }).parse(body).slug,
    );
    expect(slugs[0]).not.toBe(slugs[1]);
    expect(slugs[0]).toMatch(/^etat\/brouillons\/2026-11-30-point-projet-[0-9a-f]{6}$/);
    const listed = draftsSchema.parse(
      await (await requestJson(harness.app, '/api/drafts', { cookie: await signIn() })).json(),
    );
    const listedSlugs = new Set(slugs.map((slug) => slug.slice('etat/brouillons/'.length)));
    expect(listed.items.filter((item) => listedSlugs.has(item.slug))).toEqual([
      expect.objectContaining({ status: 'pret' }),
      expect.objectContaining({ status: 'pret' }),
    ]);
  });
});
