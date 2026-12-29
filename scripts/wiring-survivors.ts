import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { readDiff } from './changed-statements.core.ts';
import {
  indexOwnStarts,
  listChangedWires,
  listUngradedLines,
  type OwnStarts,
} from './changed-wires.core.ts';
import {
  listRunOptions,
  planWiringRuns,
  type UngradedFile,
  type WiringRun,
} from './wiring-plan.core.ts';

const NAME = '[wiring-survivors]';
const REPOSITORY = resolve(import.meta.dirname, '..');

const GRADED_MARK = '.graded';

interface RunResult {
  readonly isPassing: boolean;
  readonly ungraded: readonly UngradedFile[];
}

const [base = '', ...scopes] = process.argv.slice(2);

function readCommand(command: string, ...args: readonly string[]): string {
  return execFileSync(command, args, { encoding: 'utf8' }).trim();
}

const mergeBase = readCommand('git', 'merge-base', base, 'HEAD');

function listChangedFiles(): readonly string[] {
  const tracked = ['diff', '--name-only', '--no-renames', '--diff-filter=d', mergeBase, '--'];
  const untracked = ['ls-files', '--others', '--exclude-standard', '--'];
  return [tracked, untracked].flatMap((args) =>
    readCommand('git', ...args, ...scopes)
      .split('\n')
      .filter(Boolean),
  );
}

interface ChangedFile {
  readonly source: string;
  readonly changed: Parameters<typeof listChangedWires>[2];
}

function readChangedFile(path: string): ChangedFile {
  const source = readFileSync(path, 'utf8');
  const isNew = readCommand('git', 'ls-tree', '--name-only', mergeBase, '--', path) === '';
  const changed = isNew
    ? [{ first: 1, last: source.split('\n').length }]
    : readDiff(readCommand('git', 'diff', '--unified=0', '--no-renames', mergeBase, '--', path))
        .changed;
  return { source, changed };
}

function readOwnStarts(path: string): OwnStarts {
  const { source, changed } = readChangedFile(path);
  return indexOwnStarts(listChangedWires(path, source, changed));
}

function listLinesNoCutReads(path: string): readonly string[] {
  const { source, changed } = readChangedFile(path);
  const lines = source.split('\n');
  return listUngradedLines(path, source, changed).map(
    (line) => `${path}:${String(line)}  ${String(lines[line - 1]).trim()}`,
  );
}

function buildEnvironment(
  { needsDatabase, directory }: WiringRun,
  keys: string,
): NodeJS.ProcessEnv {
  const script = join(REPOSITORY, 'scripts/local-postgres.sh');
  return {
    ...process.env,
    DATABASE_URL: needsDatabase
      ? readCommand(script, 'start', basename(directory), 'wiring')
      : undefined,
    WIRING_KEYS: keys,
    WIRING_WORKSPACE: resolve(directory),
  };
}

function cutWires(run: WiringRun, keys: string): number | null {
  const mutate = run.files.map((path) => relative(run.directory, path)).join(',');
  const config = join(REPOSITORY, 'stryker.wiring.config.js');
  try {
    return spawnSync(
      'pnpm',
      ['exec', 'stryker', 'run', config, ...listRunOptions(run), '--mutate', mutate],
      { cwd: run.directory, stdio: 'inherit', env: buildEnvironment(run, keys) },
    ).status;
  } catch {
    return null;
  }
}

function gradeRun(run: WiringRun): RunResult {
  const wires = Object.fromEntries(
    run.files.map((path) => [relative(run.directory, path), readOwnStarts(path)]),
  );
  const isCuttable = (path: string): boolean =>
    Object.keys(wires[relative(run.directory, path)] ?? {}).length > 0;
  const nothingToCut = run.files
    .filter((path) => !isCuttable(path))
    .map((path) => ({ path, reason: 'nothing to cut on its changed lines' }));
  const files = run.files.filter(isCuttable);
  if (files.length === 0) return { isPassing: true, ungraded: nothingToCut };
  const folder = mkdtempSync(join(tmpdir(), 'wiring-'));
  const keys = join(folder, 'wires.json');
  writeFileSync(keys, JSON.stringify(wires));
  const status = cutWires({ ...run, files }, keys);
  const stopped = existsSync(`${keys}${GRADED_MARK}`)
    ? []
    : files.map((path) => ({ path, reason: 'its run stopped before a verdict' }));
  rmSync(folder, { recursive: true });
  return {
    isPassing: status === 0 && stopped.length === 0,
    ungraded: [...nothingToCut, ...stopped],
  };
}

const plan = planWiringRuns(listChangedFiles());
const results = plan.runs.map(gradeRun);
const ungraded = [...plan.ungraded, ...results.flatMap((result) => result.ungraded)];
if (plan.runs.length + ungraded.length === 0) console.log(`${NAME} no code changed since ${base}`);
if (ungraded.length > 0) {
  console.log(
    `${NAME} ${String(ungraded.length)} changed file(s) not graded, so no test is known to hold them`,
  );
  for (const { path, reason } of ungraded) console.log(`${path}  (${reason})`);
}
const uncutLines = plan.runs.flatMap(({ files }) => files.flatMap(listLinesNoCutReads));
if (uncutLines.length > 0) {
  console.log(
    `${NAME} ${String(uncutLines.length)} changed line(s) not graded, because no cut removes them`,
  );
  for (const line of uncutLines) console.log(line);
}
process.exitCode = results.every(({ isPassing }) => isPassing) ? 0 : 1;
