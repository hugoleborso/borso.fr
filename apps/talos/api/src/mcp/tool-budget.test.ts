import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { useTestSecrets } from '../../../test/app-utils';
import {
  type AssistantHarness,
  buildAssistantHarness,
  callToolText,
  openAssistant,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { seedMemoryInDatabase, writeMemory } from '../../../test/memory-fixture';
import { CONTEXT_SECTION_NAMES } from '../memory/memory-context.core';

const TOOL_COUNT = 18;
const MAXIMUM_LIST_CHARACTERS = 10_000;
const MAXIMUM_DESCRIPTION_SENTENCES = 2;
const MAXIMUM_SIMPLE_WRITE_ANSWER = 300;
const MAXIMUM_START_ANSWER = 200;
const MAXIMUM_FOLLOW_ANSWER = 300;
const MAXIMUM_WRITE_CHANGES_ANSWER = 400;
const MAXIMUM_STATE_ANSWER = 300;
const MAXIMUM_SECTION_ANSWER = 5_000;
const MAXIMUM_ACTIVATION_ANSWER = 5_000;
const SENTENCE_END = /[.!?](\s|$)/g;
const SESSION_URL = 'https://claude.ai/code/session_01ExempleInvente';

const startedSchema = z.object({ id: z.string() });
const todoSchema = z.object({ id: z.string() });

function countSentences(description: string): number {
  return description.match(SENTENCE_END)?.length ?? 0;
}

interface Task {
  readonly calls: number;
  readonly answer: string;
}

async function runOneCall(
  assistant: Client,
  name: string,
  toolArguments: Record<string, unknown> = {},
): Promise<Task> {
  return { calls: 1, answer: await callToolText(assistant, name, toolArguments) };
}

// @FollowsBlueprint test-back-e2e
describe('the tool budget a voice model reads', () => {
  useAssistantEnvironment();

  let harness: AssistantHarness;
  let assistant: Client;

  beforeEach(async () => {
    harness = buildAssistantHarness();
    await seedMemoryInDatabase();
    assistant = await openAssistant(harness);
  });

  it('lists eighteen tools in at most 10000 characters, each described in two sentences at most', async () => {
    const { tools } = await assistant.listTools();

    expect(tools).toHaveLength(TOOL_COUNT);
    expect(JSON.stringify(tools).length).toBeLessThanOrEqual(MAXIMUM_LIST_CHARACTERS);
    for (const tool of tools) {
      expect({ tool: tool.name, sentences: countSentences(tool.description ?? '') }).toEqual({
        tool: tool.name,
        sentences: expect.toSatisfy(
          (sentences: number) => sentences <= MAXIMUM_DESCRIPTION_SENTENCES,
        ),
      });
    }
    const descriptions = new Map(tools.map((tool) => [tool.name, tool.description ?? '']));
    expect(descriptions.get('activate_talos')).toContain('« Active Talos »');
    expect(descriptions.get('start_claude_code_session')).toContain('mcp-runs.<id>');
    expect(descriptions.get('start_claude_code_session')).toContain('get_claude_code_session');
    expect(descriptions.get('complete_todo')).toContain('get_startup_context');
    expect(descriptions.get('complete_todo')).toContain('search_memory');
    expect(descriptions.get('create_draft')).toContain('never sends');
  });

  it('does each simple write in one call answered in at most 300 characters', async () => {
    const todo = await runOneCall(assistant, 'add_todo', { text: 'Appeler Alice' });
    const { id } = todoSchema.parse(JSON.parse(todo.answer));
    const tasks = [
      await runOneCall(assistant, 'add_friction', { what: 'a', cause: 'b', culprit: 'c' }),
      todo,
      await runOneCall(assistant, 'complete_todo', { id }),
      await runOneCall(assistant, 'add_journal_entry', { heading: 'Vocal', markdown: 'Note.' }),
      await runOneCall(assistant, 'create_draft', {
        channel: 'mail',
        recipients: 'Alice',
        subject: 'Point',
        body: 'Bonjour',
      }),
    ];
    for (const task of tasks) {
      expect(task.calls).toBe(1);
      expect(task.answer.length).toBeLessThanOrEqual(MAXIMUM_SIMPLE_WRITE_ANSWER);
    }
  });

  it('adds a todo through write_changes in one call answered in at most 400 characters', async () => {
    const task = await runOneCall(assistant, 'write_changes', {
      idempotencyKey: 'vocal-todo',
      actor: 'claude-vocal',
      operations: [{ op: 'todo.add', list: 'personal', text: 'Arroser' }],
    });
    expect(task.answer.length).toBeLessThanOrEqual(MAXIMUM_WRITE_CHANGES_ANSWER);
  });

  it('lists the skills and activates Talos in one call each, under the measured ceiling', async () => {
    await writeMemory(
      [
        { op: 'document.write', slug: 'talos/vocal', content: 'Réponds en deux phrases.' },
        { op: 'document.write', slug: 'talos/claude-md', content: '# Talos\nRègles de maison.' },
        { op: 'document.write', slug: 'talos/regles', content: 'Jamais de tiret long.' },
        { op: 'document.write', slug: 'preferences/redaction', content: 'Phrases courtes.' },
        { op: 'document.write', slug: 'talos/skills/brief', content: '# Écrire le brief' },
      ],
      'activation-documents',
    );

    const skills = await runOneCall(assistant, 'list_skills');
    const activation = await runOneCall(assistant, 'activate_talos');

    expect(skills.calls).toBe(1);
    expect(activation.calls).toBe(1);
    expect(activation.answer.length).toBeLessThanOrEqual(MAXIMUM_ACTIVATION_ANSWER);
  });

  it('starts a session in at most 200 characters and follows it in at most 300', async () => {
    useTestSecrets({
      'fire-url': 'https://fire.test',
      'fire-token': 'jeton',
      'secret-phrase': 'p',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () => await Promise.resolve(Response.json({ claude_code_session_url: SESSION_URL })),
      ),
    );

    const started = await runOneCall(assistant, 'start_claude_code_session', {
      instruction: 'Trie mes mails',
    });
    const { id } = startedSchema.parse(JSON.parse(started.answer));
    const followed = await runOneCall(assistant, 'get_claude_code_session', { id });

    expect(started.answer.length).toBeLessThanOrEqual(MAXIMUM_START_ANSWER);
    expect(followed.answer.length).toBeLessThanOrEqual(MAXIMUM_FOLLOW_ANSWER);
  });

  it('reads a state value in at most 300 characters and each context section in one call under 5000', async () => {
    const state = await runOneCall(assistant, 'read_state', { key: 'last_scan' });

    expect(state.answer.length).toBeLessThanOrEqual(MAXIMUM_STATE_ANSWER);
    for (const section of CONTEXT_SECTION_NAMES) {
      const context = await runOneCall(assistant, 'get_startup_context', { section });
      expect({ section, size: context.answer.length }).toEqual({
        section,
        size: expect.toSatisfy((size: number) => size <= MAXIMUM_SECTION_ANSWER),
      });
    }
  });
});
