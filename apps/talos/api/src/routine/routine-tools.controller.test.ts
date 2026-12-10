import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { count } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { useTestSecrets } from '../../../test/app-utils';
import {
  type AssistantHarness,
  buildAssistantHarness,
  callTool,
  openAssistant,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { getDatabase } from '../database/client';
import { routineRunTable } from './routine.schema';

const FIRE_URL = 'https://api.anthropic.com/v1/routines/r1/fire';
const SESSION_URL = 'https://claude.ai/code/session_01ExempleInvente';
const INSTRUCTION = 'Trie mes mails de la semaine';
const NOW = new Date('2026-11-29T10:00:00.000Z');
const UNKNOWN_RUN = '5f2c7d0e-3b1a-4c2e-9f4d-1a2b3c4d5e6f';

const startedSchema = z.object({ id: z.uuid(), sessionUrl: z.string() });
const fireBodySchema = z.object({ text: z.string() });

function configureRoutine(): void {
  useTestSecrets({ 'fire-url': FIRE_URL, 'fire-token': 'jeton', 'secret-phrase': 'phrase' });
}

function answerFireWith(answer: () => Promise<Response>) {
  const fire = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fire);
  return fire;
}

async function answerSession(): Promise<Response> {
  return await Promise.resolve(Response.json({ claude_code_session_url: SESSION_URL }));
}

async function countRuns(): Promise<number> {
  const rows = await getDatabase().select({ runs: count() }).from(routineRunTable);
  return rows[0]?.runs ?? 0;
}

// @FollowsBlueprint test-back-e2e
describe('Claude Code session tools (back-e2e)', () => {
  useAssistantEnvironment();

  let harness: AssistantHarness;
  let assistant: Client;

  beforeEach(async () => {
    harness = buildAssistantHarness(NOW);
    assistant = await openAssistant(harness);
  });

  it('fires the routine with the run id and the instruction, and keeps the run', async () => {
    configureRoutine();
    const fire = answerFireWith(answerSession);

    const reply = await callTool(assistant, 'start_claude_code_session', {
      instruction: `  ${INSTRUCTION}  `,
    });

    const { id, sessionUrl } = startedSchema.parse(reply.body);
    expect(sessionUrl).toBe(SESSION_URL);
    const [url, init] = fire.mock.calls[0] ?? [];
    expect(url).toBe(FIRE_URL);
    const { text } = fireBodySchema.parse(JSON.parse(z.string().parse(init?.body)));
    expect(text).toBe(`phrase\nmessage: [mcp-run ${id}] ${INSTRUCTION}`);
    const runs = await getDatabase().select().from(routineRunTable);
    expect(runs).toEqual([
      {
        id,
        trigger: 'message',
        subject: `[mcp-run ${id}] ${INSTRUCTION}`,
        sessionUrl: SESSION_URL,
        firedAt: NOW,
      },
    ]);
  });

  it('keeps at most 200 characters of the fire text as the subject', async () => {
    configureRoutine();
    answerFireWith(answerSession);

    await callTool(assistant, 'start_claude_code_session', { instruction: 'a'.repeat(4_000) });

    const [run] = await getDatabase().select().from(routineRunTable);
    expect(run?.subject).toHaveLength(200);
    expect(run?.subject.startsWith('[mcp-run ')).toBe(true);
  });

  it('answers not-configured without a fire address, and stores no run', async () => {
    const fire = answerFireWith(answerSession);

    const reply = await callTool(assistant, 'start_claude_code_session', {
      instruction: INSTRUCTION,
    });

    expect(reply).toMatchObject({ isError: true, body: { error: 'not-configured' } });
    expect(fire).not.toHaveBeenCalled();
    expect(await countRuns()).toBe(0);
  });

  it('answers routine-fire-failed when the fire fails, and stores no run', async () => {
    configureRoutine();
    answerFireWith(async () => await Promise.resolve(new Response('', { status: 500 })));

    const reply = await callTool(assistant, 'start_claude_code_session', {
      instruction: INSTRUCTION,
    });

    expect(reply).toEqual({
      isError: true,
      body: { error: 'routine-fire-failed', message: 'Le lancement de la session a échoué.' },
    });
    expect(await countRuns()).toBe(0);
  });

  it('refuses an empty instruction before firing anything', async () => {
    configureRoutine();
    const fire = answerFireWith(answerSession);

    const reply = await callTool(assistant, 'start_claude_code_session', { instruction: '   ' });

    expect(reply.isError).toBe(true);
    expect(fire).not.toHaveBeenCalled();
  });

  it('follows a session as running, then reads the result the routine wrote', async () => {
    configureRoutine();
    answerFireWith(answerSession);
    const { id } = startedSchema.parse(
      (await callTool(assistant, 'start_claude_code_session', { instruction: INSTRUCTION })).body,
    );

    expect(await callTool(assistant, 'get_claude_code_session', { id })).toEqual({
      isError: false,
      body: { status: 'running', sessionUrl: SESSION_URL, firedAt: NOW.toISOString() },
    });

    await callTool(assistant, 'write_changes', {
      idempotencyKey: `routine-${id}`,
      actor: 'routine',
      operations: [
        {
          op: 'state.set',
          key: `mcp-runs.${id}`,
          value: { status: 'done', summary: 'Mails triés.', links: [] },
        },
      ],
    });

    expect(await callTool(assistant, 'get_claude_code_session', { id })).toEqual({
      isError: false,
      body: {
        status: 'done',
        summary: 'Mails triés.',
        links: [],
        sessionUrl: SESSION_URL,
        firedAt: NOW.toISOString(),
      },
    });
  });

  it('answers routine-run-not-found for an id it never started', async () => {
    expect(await callTool(assistant, 'get_claude_code_session', { id: UNKNOWN_RUN })).toEqual({
      isError: true,
      body: { error: 'routine-run-not-found', message: 'Session introuvable.' },
    });
  });
});
