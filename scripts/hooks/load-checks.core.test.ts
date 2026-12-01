import { describe, expect, it, vi } from 'vitest';
import { loadChecksOrRerun } from './load-checks.core.ts';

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
