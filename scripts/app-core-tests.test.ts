import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

const SCRIPT = 'scripts/app-core-tests.sh';
const packageSchema = z.object({ scripts: z.record(z.string(), z.string()) });

const RUN_IN_CI = ['core', 'core-ungated', 'back-e2e'];
const RUN_IN_CI_FOR_ONE_APP: Readonly<Record<string, readonly string[]>> = {
  pragma: ['back-e2e-assistants'],
};
const PROJECT_NAME = /^\s+name: '([^']+)'/gmu;

const APPS = readdirSync('apps').filter((app) => existsSync(`apps/${app}/vitest.config.ts`));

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

  it('counts coverage on the gated project alone', () => {
    expect(runWithPnpmThat('none', '--coverage', '--changed', 'abc')).toEqual({
      status: 0,
      calls: [
        'exec vitest run --project core --changed abc --coverage',
        'exec vitest run --project core-ungated --changed abc',
      ],
    });
  });

  it('counts none when none is asked', () => {
    expect(runWithPnpmThat('none').calls).toEqual([
      'exec vitest run --project core',
      'exec vitest run --project core-ungated',
    ]);
  });

  it.each(['*--coverage', '*core-ungated*'])(
    'fails when %s fails, and still runs both',
    (failing) => {
      const run = runWithPnpmThat(failing, '--coverage');
      expect(run.status).toBe(1);
      expect(run.calls).toHaveLength(2);
    },
  );

  it.each(APPS)('is what `test:core` calls when %s splits its tests, and only then', (app) => {
    const { scripts } = packageSchema.parse(
      JSON.parse(readFileSync(`apps/${app}/package.json`, 'utf8')),
    );
    const isSplit = readFileSync(`apps/${app}/vitest.config.ts`, 'utf8').includes("'core-ungated'");
    expect(scripts['test:core'] === `../../${SCRIPT}`).toBe(isSplit);
  });
  it.each(APPS)('refuses a project that CI never runs, in %s', (app) => {
    const config = readFileSync(`apps/${app}/vitest.config.ts`, 'utf8');
    const names = [...config.matchAll(PROJECT_NAME)].map(([, name]) => name);
    const known = new Set([...RUN_IN_CI, ...(RUN_IN_CI_FOR_ONE_APP[app] ?? [])]);
    expect(names.filter((name) => name === undefined || !known.has(name))).toEqual([]);
  });
});
