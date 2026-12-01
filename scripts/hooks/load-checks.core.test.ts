import { describe, expect, it, vi } from 'vitest';
import { type CheckLoading, loadChecksOrRerun } from './load-checks.core.ts';

const CHECKS = { SessionStart: [] };
const RERUN_STATUS = 3;

class ExitCalled extends Error {
  constructor(readonly status: number) {
    super(`exit ${status}`);
  }
}

function missingPackage(): Error {
  return Object.assign(new Error("Cannot find package 'oxc-parser'"), {
    code: 'ERR_MODULE_NOT_FOUND',
  });
}

function loadingWith(
  importChecks: () => Promise<typeof CHECKS>,
  isRerun = false,
): CheckLoading<typeof CHECKS> & { install: () => void; rerun: () => number } {
  return {
    importChecks,
    isRerun,
    install: vi.fn(),
    rerun: vi.fn(() => RERUN_STATUS),
    exit: (status) => {
      throw new ExitCalled(status);
    },
  };
}

// @FollowsBlueprint test-pure-unit
describe('loadChecksOrRerun', () => {
  it('returns the checks when they load, and installs nothing', async () => {
    const loading = loadingWith(async () => CHECKS);

    await expect(loadChecksOrRerun(loading)).resolves.toBe(CHECKS);
    expect(loading.install).not.toHaveBeenCalled();
  });

  it('installs, then exits with the status of a new process, when a package is missing', async () => {
    const loading = loadingWith(async () => {
      throw missingPackage();
    });

    await expect(loadChecksOrRerun(loading)).rejects.toEqual(new ExitCalled(RERUN_STATUS));
    expect(loading.install).toHaveBeenCalledOnce();
    expect(loading.rerun).toHaveBeenCalledOnce();
  });

  it('throws without installing again when the rerun still misses a package, so a failed install ends the hook', async () => {
    const loading = loadingWith(async () => {
      throw missingPackage();
    }, true);

    await expect(loadChecksOrRerun(loading)).rejects.toThrow("Cannot find package 'oxc-parser'");
    expect(loading.install).not.toHaveBeenCalled();
    expect(loading.rerun).not.toHaveBeenCalled();
  });

  it('throws any other failure without installing', async () => {
    for (const failure of [new Error('syntax'), 'not an error']) {
      const loading = loadingWith(async () => {
        throw failure;
      });

      await expect(loadChecksOrRerun(loading)).rejects.toBe(failure);
      expect(loading.install).not.toHaveBeenCalled();
    }
  });
});
