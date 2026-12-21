import { describe, expect, it, vi } from 'vitest';
import type { HookWorld } from './check.core.ts';
import { loadChecksOrRerun, standInForUnloadableChecks } from './load-checks.core.ts';

const CHECKS = { SessionStart: [] };

class RerunCalled extends Error {}

function failingWith(failure: unknown): () => Promise<typeof CHECKS> {
  return async () => {
    throw failure;
  };
}

function spyRerun() {
  return vi.fn((): never => {
    throw new RerunCalled();
  });
}

const missingPackage = Object.assign(new Error("Cannot find package 'oxc-parser'"), {
  code: 'ERR_MODULE_NOT_FOUND',
});

// @FollowsBlueprint test-pure-unit
describe('loadChecksOrRerun', () => {
  it('returns the checks when they load, and reruns nothing', async () => {
    const installAndRerun = spyRerun();

    await expect(loadChecksOrRerun(async () => CHECKS, installAndRerun)).resolves.toBe(CHECKS);
    expect(installAndRerun).not.toHaveBeenCalled();
  });

  it('installs and reruns in a new process when a package is missing', async () => {
    const installAndRerun = spyRerun();

    await expect(loadChecksOrRerun(failingWith(missingPackage), installAndRerun)).rejects.toThrow(
      RerunCalled,
    );
    expect(installAndRerun).toHaveBeenCalledOnce();
  });

  it('throws when the rerun still misses a package, so a failed install ends the hook', async () => {
    await expect(loadChecksOrRerun(failingWith(missingPackage), null)).rejects.toBe(missingPackage);
  });

  it('throws any other failure without installing', async () => {
    const otherCode = Object.assign(new Error('denied'), { code: 'EACCES' });
    const notAnError = { code: 'ERR_MODULE_NOT_FOUND' };
    for (const failure of [new Error('syntax'), otherCode, notAnError, 'not an error']) {
      const installAndRerun = spyRerun();

      await expect(loadChecksOrRerun(failingWith(failure), installAndRerun)).rejects.toBe(failure);
      expect(installAndRerun).not.toHaveBeenCalled();
    }
  });
});

function buildSyntaxFailure(): Error {
  const failure = new SyntaxError('Merge conflict marker encountered.');
  failure.stack = [
    'file:///repo/scripts/hooks/checks/one.core.ts:63',
    '<<<<<<< HEAD',
    '',
    'SyntaxError [ERR_INVALID_TYPESCRIPT_SYNTAX]: Merge conflict marker encountered.',
    '    at parseTypeScript (node:internal/modules/typescript:72:36)',
  ].join('\n');
  return failure;
}

const NOTICE = [
  '[hooks-down] No hook check ran on this call, because the checks do not load: file:///repo/scripts/hooks/checks/one.core.ts:63 SyntaxError [ERR_INVALID_TYPESCRIPT_SYNTAX]: Merge conflict marker encountered.',
  '[hooks-down] Every guard of scripts/hooks is off until that file parses. Repair it before any other call.',
].join('\n');

// @FollowsBlueprint test-pure-unit
describe('standInForUnloadableChecks', () => {
  const world: HookWorld = {
    projectDirectory: '/repo',
    readEnvironment: () => undefined,
    readText: () => null,
    run: () => ({ status: 0, stdout: '', stderr: '' }),
  };
  const judge = (failure: unknown, toolName?: string) =>
    standInForUnloadableChecks(failure).PreToolUse[0]?.run(
      { hook_event_name: 'PreToolUse', ...(toolName === undefined ? {} : { tool_name: toolName }) },
      world,
    );

  it('refuses a subagent, which would start with every guard off', () => {
    for (const toolName of ['Agent', 'Task']) {
      expect(judge(buildSyntaxFailure(), toolName)).toEqual({
        kind: 'refuse',
        rule: 'hooks-down',
        summary: 'the hook checks do not load',
        lines: NOTICE.split('\n'),
      });
    }
  });

  it('lets a repair tool run and tells it why no check ran', () => {
    for (const toolName of ['Bash', 'Edit', 'AgentOutput', 'SubTask', undefined]) {
      expect(judge(buildSyntaxFailure(), toolName)).toEqual({ kind: 'context', text: NOTICE });
    }
  });

  it('names a failure that is no error, or whose stack names no error line', () => {
    expect(judge('boom')).toEqual({
      kind: 'context',
      text: NOTICE.replace(/load: .*/u, 'load: boom '),
    });
    const bare = new Error('x');
    bare.stack = 'only-line';
    expect(judge(bare)).toMatchObject({ text: NOTICE.replace(/load: .*/u, 'load: only-line ') });
  });

  it('speaks on the events that carry context to the model, on every tool, and nowhere else', () => {
    const checks = standInForUnloadableChecks('boom');
    const [check] = checks.PreToolUse;
    expect(check).toMatchObject({ name: 'hooks-down', tools: null });
    expect(checks).toEqual({
      PreToolUse: [check],
      PostToolUse: [check],
      PostToolUseFailure: [],
      Stop: [],
      SessionStart: [check],
    });
  });
});
