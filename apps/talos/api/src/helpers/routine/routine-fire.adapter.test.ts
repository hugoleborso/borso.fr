/**
 * @vitest-environment node
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInWideEvent } from '../observability/wide-event.adapter';
import { type SecretName, useSecretReader } from '../secrets/secrets.setup';
import { fireRoutine } from './routine-fire.adapter';

function readsSecrets(secrets: Partial<Record<SecretName, string>>) {
  return async (name: SecretName) => await Promise.resolve(secrets[name]);
}

const CONFIGURED = readsSecrets({
  'fire-url': 'https://api.anthropic.com/v1/routines/r1/fire',
  'fire-token': 'jeton',
  'secret-phrase': 'phrase',
});

const SESSION_URL = 'https://claude.ai/code/session_01ExempleInvente';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function readEventOf(work: () => Promise<unknown>): Promise<unknown> {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await runInWideEvent({}, work);
  const line = String(write.mock.calls[0]?.[0]);
  write.mockRestore();
  const writtenEvent: unknown = JSON.parse(line);
  return writtenEvent;
}

// @FollowsBlueprint test-node-adapter
describe('fireRoutine', () => {
  it('records the call and its status, and never the address, on the wide event', async () => {
    const event = await readEventOf(() =>
      fireRoutine('proposition', 'p.md', {
        fetcher: async () => await Promise.resolve(new Response('{}', { status: 401 })),
        readSecret: CONFIGURED,
      }),
    );
    expect(event).toMatchObject({ 'routine.calls': 1, 'routine.status_code': 401 });
    expect(JSON.stringify(event)).not.toContain('api.anthropic.com');
  });

  it('skips the call when no fire url is configured', async () => {
    const fetcher = vi.fn();
    expect(
      await fireRoutine('proposition', 'etat/propositions/a.md', {
        fetcher,
        readSecret: readsSecrets({}),
      }),
    ).toEqual({ kind: 'skipped' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('posts the file to the routine with the contract headers', async () => {
    const fetcher = vi.fn(
      async () =>
        await Promise.resolve(
          Response.json({
            type: 'routine_fire',
            claude_code_session_id: 'session_01ExempleInvente',
            claude_code_session_url: SESSION_URL,
          }),
        ),
    );
    expect(
      await fireRoutine('proposition', 'etat/propositions/p.md', {
        fetcher,
        readSecret: CONFIGURED,
      }),
    ).toEqual({ kind: 'fired', sessionUrl: SESSION_URL });
    expect(fetcher).toHaveBeenCalledWith('https://api.anthropic.com/v1/routines/r1/fire', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer jeton',
        'anthropic-beta': 'experimental-cc-routine-2026-04-01',
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: 'phrase\nproposition: etat/propositions/p.md' }),
    });
  });

  it('reports a fire whose answer is not JSON as fired without an address', async () => {
    const fetcher = vi.fn(async () => await Promise.resolve(new Response('ok', { status: 200 })));
    expect(await fireRoutine('message', 'Bonjour', { fetcher, readSecret: CONFIGURED })).toEqual({
      kind: 'fired',
      sessionUrl: null,
    });
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/routines/r1/fire',
      expect.objectContaining({ body: JSON.stringify({ text: 'phrase\nmessage: Bonjour' }) }),
    );
  });

  it('reports a refused call', async () => {
    const fetcher = vi.fn(async () => await Promise.resolve(new Response('{}', { status: 401 })));
    expect(await fireRoutine('proposition', 'p.md', { fetcher, readSecret: CONFIGURED })).toEqual({
      kind: 'failed',
      status: 401,
    });
  });

  it('reports a network failure without throwing, since the file is already committed, and names it on the wide event', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const fetcher = vi.fn(async () => await Promise.reject(new TypeError('réseau coupé')));
    expect(
      await runInWideEvent({}, () =>
        fireRoutine('proposition', 'p.md', { fetcher, readSecret: CONFIGURED }),
      ),
    ).toEqual({ kind: 'failed', status: 0 });
    expect(write).toHaveBeenCalledOnce();
    expect(JSON.parse(String(write.mock.calls[0]?.[0]))).toMatchObject({
      'routine.fire_failure': 'TypeError',
    });
  });

  it('uses the global fetch by default', async () => {
    const fetcher = vi.fn(async () => await Promise.resolve(new Response('{}', { status: 200 })));
    vi.stubGlobal('fetch', fetcher);
    expect(await fireRoutine('proposition', 'p.md', { readSecret: CONFIGURED })).toEqual({
      kind: 'fired',
      sessionUrl: null,
    });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

describe('fireRoutine without an injected secret reader', () => {
  it('reads the fire url through the installed secret reader', async () => {
    useSecretReader(readsSecrets({}));
    const fetcher = vi.fn();
    expect(await fireRoutine('proposition', 'p.md', { fetcher })).toEqual({ kind: 'skipped' });
  });
});
