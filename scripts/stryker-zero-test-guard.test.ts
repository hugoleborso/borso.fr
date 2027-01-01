import { execFile } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ZeroTestGuardReporter } from '../stryker-zero-test-guard.js';

const GUARD = new URL('../stryker-zero-test-guard.js', import.meta.url).href;
const INSTALLED_PACKAGES = fileURLToPath(new URL('../node_modules', import.meta.url));
const START_TIMEOUT_MILLISECONDS = 60_000;

const FILES = {
  'menu.core.js': `
export const isOpen = (hour) => (globalThis.__stryker__.activeMutant === '7' ? true : hour > 8);
`,
  'menu.core.test.js': `
import { appendFileSync } from 'node:fs';
import { beforeEach, expect, it } from 'vitest';
import { isOpen } from './menu.core.js';
let cards = 6;
beforeEach(({ task }) => appendFileSync('plays.log', task.name + '\\n'));
it('picks 3 cards', () => { cards = 3; });
it('reads the cards its neighbour picked', () => { isOpen(7); expect(cards).toBe(3); });
it('asserts nothing on the hour', () => { isOpen(7); });
it('is closed at 7', () => { expect(isOpen(7)).toBe(false); });
`,
  'play.mjs': `
import { resolve } from 'node:path';
import { strykerPlugins } from ${JSON.stringify(GUARD)};
const log = { isDebugEnabled: () => false };
const injector = {
  injectFunction: (create) => create(injector),
  provideValue: () => injector,
  injectClass: (Runner) => new Runner({ vitest: { related: false } }, log, '__stryker__'),
};
const runner = strykerPlugins.find(({ kind }) => kind === 'TestRunner').factory(injector);
await runner.init();
const verdicts = [];
for (const names of JSON.parse(process.argv[2])) {
  const { status, errorMessage } = await runner.mutantRun({
    activeMutant: { id: '7' },
    mutantActivation: 'runtime',
    sandboxFileName: resolve('menu.core.js'),
    testFilter: names.map((name) => 'menu.core.test.js#' + name),
  });
  verdicts.push({ status, errorMessage });
}
await runner.dispose();
process.exitCode = 0;
console.log('verdicts ' + JSON.stringify(verdicts));
`,
} as const;

const KEPT_ALONE = 'reads the cards its neighbour picked';
const PLAYS = [
  [KEPT_ALONE],
  ['picks 3 cards', KEPT_ALONE, 'is closed at 7'],
  ['asserts nothing on the hour'],
  ['is closed at 7'],
  ['is closed at 7'],
];

describe('the verdict of a mutant', () => {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'guarded-runner-')));
  const seen: { verdicts: unknown; plays: readonly string[] } = { verdicts: [], plays: [] };

  beforeAll(async () => {
    symlinkSync(INSTALLED_PACKAGES, join(folder, 'node_modules'));
    for (const [path, content] of Object.entries(FILES)) writeFileSync(join(folder, path), content);
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ['play.mjs', JSON.stringify(PLAYS)],
      { cwd: folder },
    );
    seen.verdicts = JSON.parse(/^verdicts (.*)$/mu.exec(stdout)?.[1] ?? '[]');
    seen.plays = readFileSync(join(folder, 'plays.log'), 'utf8').trim().split('\n');
  }, START_TIMEOUT_MILLISECONDS);

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it('is a kill only when the same tests pass without the mutant', () => {
    expect(seen.verdicts).toEqual([
      {
        status: 'error',
        errorMessage: expect.stringMatching(
          /^these tests fail without the mutant too: expected 6 to be 3/u,
        ),
      },
      { status: 'killed' },
      { status: 'survived' },
      { status: 'killed' },
      { status: 'killed' },
    ]);
  });

  it('costs one play without the mutant for each set of tests, not for each kill', () => {
    const playsOfTheTwoLastMutants = seen.plays.slice(
      seen.plays.indexOf('asserts nothing on the hour') + 1,
    );
    expect(playsOfTheTwoLastMutants).toEqual(Array.from({ length: 3 }, () => 'is closed at 7'));
  });
});

describe('the report of a run', () => {
  it('fails the run on a mutant whose tests fail without it', () => {
    const logger = { error: vi.fn(), info: vi.fn() };
    const statusReason = 'these tests fail without the mutant too: expected 6 to be 3\nDiff';
    const mutant = {
      location: { start: { line: 2 } },
      mutatorName: 'BlockStatement',
      statusReason,
    };
    const { exitCode: exitCodeBefore } = process;

    new ZeroTestGuardReporter(logger, { mutate: [] }).onMutationTestReportReady({
      files: { 'menu.core.ts': { mutants: [{ ...mutant, status: 'RuntimeError' }] } },
    });
    const { exitCode } = process;
    process.exitCode = exitCodeBefore;

    expect(exitCode).toBe(1);
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringMatching(
        /menu\.core\.ts:2 BlockStatement: these tests fail without the mutant too: expected 6 to be 3$/u,
      ),
    );
  });
});
