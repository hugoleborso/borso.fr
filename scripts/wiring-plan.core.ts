import { posix } from 'node:path';
import { isTestFile } from './test-file.core.ts';

export interface WiringRun {
  readonly directory: string;
  readonly needsDatabase: boolean;
  readonly files: readonly string[];
}

export interface UngradedFile {
  readonly path: string;
  readonly reason: string;
}

export interface WiringPlan {
  readonly runs: readonly WiringRun[];
  readonly ungraded: readonly UngradedFile[];
}

const TYPESCRIPT = /\.tsx?$/u;
const RUN_BY_A_MACHINE = /\.(?:[cm]?jsx?|sh|py|css|html|sql|ya?ml|json|webmanifest)$/u;
const TESTED_WORKSPACE = /^(?:(?:apps|packages)\/[^/]+|infra\/(?:cdk|shared))(?=\/)/u;
const TESTED_AT_THE_ROOT = /^scripts\//u;
const HELPS_A_BROWSER_TEST = /^apps\/[^/]+\/browser\//u;
const READ_BY_A_TOOL = /\.(?:config|d)\.ts$/u;
const NEEDS_THE_DATABASE = /^apps\/[^/]+\/api\//u;
const ROOT = '.';

function isCode(path: string): boolean {
  return TYPESCRIPT.test(path) || RUN_BY_A_MACHINE.test(path);
}

function findWorkspace(path: string): string | undefined {
  return TESTED_WORKSPACE.exec(path)?.[0] ?? (TESTED_AT_THE_ROOT.test(path) ? ROOT : undefined);
}

function findReasonNotToGrade(path: string): string | null {
  if (!TYPESCRIPT.test(path)) return 'not TypeScript';
  if (READ_BY_A_TOOL.test(path)) return 'read by a tool, and by no test';
  return findWorkspace(path) === undefined ? 'in no workspace with tests' : null;
}

export function composeStrykerCommand(run: WiringRun, config: string): readonly string[] {
  const oneCutAtATime = run.needsDatabase ? ['--concurrency', '1'] : [];
  const mutate = run.files.map((path) => posix.relative(run.directory, path)).join(',');
  return ['exec', 'stryker', 'run', config, ...oneCutAtATime, '--mutate', mutate];
}

// @FollowsBlueprint core-decision
export function planWiringRuns(changed: readonly string[]): WiringPlan {
  const code = changed.filter(
    (path) => isCode(path) && !isTestFile(path) && !HELPS_A_BROWSER_TEST.test(path),
  );
  const ungraded = code.flatMap((path) => {
    const reason = findReasonNotToGrade(path);
    return reason === null ? [] : [{ path, reason }];
  });
  const graded = code.filter((path) => findReasonNotToGrade(path) === null);
  const byRun = Map.groupBy(
    graded,
    (path) => `${String(findWorkspace(path))} ${String(NEEDS_THE_DATABASE.test(path))}`,
  );
  const runs = [...byRun].map(([key, files]) => {
    const [directory = ROOT, needsDatabase] = key.split(' ');
    return { directory, needsDatabase: needsDatabase === 'true', files };
  });
  return { runs, ungraded };
}
