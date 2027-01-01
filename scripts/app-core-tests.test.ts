import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = 'scripts/app-core-tests.sh';

describe('the tests of an application that need no database', () => {
  let folder = '';

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'app-core-tests-'));
  });

  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  function runWithPnpmThat(exitsWhen: string, ...words: string[]) {
    const pnpm = join(folder, 'pnpm');
    const calls = join(folder, 'calls');
    writeFileSync(
      pnpm,
      `#!/usr/bin/env bash\necho "$*" >>"${calls}"\ncase "$*" in ${exitsWhen}) exit 1 ;; esac\n`,
    );
    chmodSync(pnpm, 0o755);
    const { status } = spawnSync(SCRIPT, words, {
      env: { ...process.env, PATH: `${folder}:${process.env.PATH}` },
    });
    return { status, calls: readFileSync(calls, 'utf8').trim().split('\n') };
  }

  it('counts coverage on the gated project alone, where an application splits the others off', () => {
    expect(runWithPnpmThat('none', 'pragma', '--changed', 'abc')).toEqual({
      status: 0,
      calls: [
        'exec vitest run --project core --changed abc --coverage',
        'exec vitest run --project core-ungated --changed abc',
      ],
    });
  });

  it('counts coverage on the whole suite of any other application', () => {
    expect(runWithPnpmThat('none', '@borso-app/talos', '--changed', 'abc')).toEqual({
      status: 0,
      calls: ['run test:core --changed abc --coverage'],
    });
  });

  it.each(['*--coverage', '*core-ungated*'])(
    'fails when %s fails, and still runs both',
    (failing) => {
      const run = runWithPnpmThat(failing, 'archipel');
      expect(run.status).toBe(1);
      expect(run.calls).toHaveLength(2);
    },
  );
});
