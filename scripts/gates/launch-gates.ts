import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { openRepository, type RepositoryView } from './repository.adapter.ts';
import type { Repository } from './repository.types.ts';
import {
  describeCount,
  describeRefusals,
  isGateCodeTouched,
  type RunnableGate,
  type Selection,
} from './runner.core.ts';

const GATE_FILE = /^(?<name>.+)\.gate\.ts$/u;
const USAGE =
  'usage: scripts/gates/run.ts [--staged | --since <base>] [<gate>... | <gate> <path>...]';

export interface GateLaunch {
  readonly root: string;
  readonly callerFolder: string;
  readonly words: readonly string[];
}

export interface GateLaunchResult {
  readonly status: number;
  readonly counts: readonly string[];
  readonly refusals: readonly string[];
}

interface LoadedGate {
  readonly name: string;
  readonly gate: RunnableGate;
}

export function listGateNames(): string[] {
  return readdirSync(import.meta.dirname)
    .flatMap((file) => GATE_FILE.exec(file)?.groups?.name ?? [])
    .toSorted();
}

export async function loadGate(name: string): Promise<RunnableGate> {
  const loaded: { readonly gate: RunnableGate } = await import(`./${name}.gate.ts`);
  return loaded.gate;
}

function readWords(words: readonly string[]) {
  const known = new Set(listGateNames());
  const isStaged = words[0] === '--staged';
  const base = words[0] === '--since' ? words[1] : undefined;
  const others = words.slice((isStaged ? 1 : 0) + (base === undefined ? 0 : 2));
  const names = others.filter((word) => known.has(word));
  const paths = others.filter((word) => !known.has(word));
  const isUnderstood =
    paths.every((path) => !path.startsWith('--')) && (paths.length === 0 || names.length === 1);
  return isUnderstood ? { isStaged, base, names, paths } : null;
}

function selectForCommit(
  { name, gate }: LoadedGate,
  touchedLines: readonly string[],
): Selection | null {
  const paths = touchedLines.map((line) => line.slice(line.indexOf(' ') + 1));
  if (gate.judgedOn === 'tree' && isGateCodeTouched(name, paths)) return { kind: 'all' };
  if (gate.judgedOn === 'session') return null;
  if (!touchedLines.some((line) => gate.scope.test(line))) return null;
  return {
    kind: 'touched',
    touched: {
      paths: new Set(paths),
      hasRemoval: touchedLines.some((line) => line.startsWith('D ')),
    },
  };
}

function refuseLaunch(why: string): GateLaunchResult {
  return { status: 2, counts: [], refusals: [why, USAGE] };
}

function reportRuns(
  runs: readonly (LoadedGate & { readonly selection: Selection })[],
  repository: Repository,
): GateLaunchResult {
  const reports = runs.map(({ name, gate, selection }) => ({
    name,
    gate,
    report: gate.run(repository, selection),
  }));
  const hasRefusal = reports.some(
    ({ gate, report }) => gate.judgedOn !== 'session' && report.refused > 0,
  );
  return {
    status: hasRefusal ? 1 : 0,
    counts: reports.map(({ name, report }) => describeCount(name, report)),
    refusals: reports.flatMap(({ name, report }) => describeRefusals(name, report)),
  };
}

export async function launchGates(launch: GateLaunch): Promise<GateLaunchResult> {
  const words = readWords(launch.words);
  if (words === null) return refuseLaunch(`not understood: ${launch.words.join(' ')}`);
  const { isStaged, base, names, paths } = words;
  const view: RepositoryView =
    base === undefined ? { kind: isStaged ? 'commit' : 'checkout' } : { kind: 'branch', base };
  const repository = openRepository(launch.root, view);
  const gates: readonly LoadedGate[] = await Promise.all(
    (names.length > 0 ? names : listGateNames()).map(async (name) => ({
      name,
      gate: await loadGate(name),
    })),
  );
  if (paths.length > 0) {
    if (!gates.every(({ gate }) => gate.canReadGivenPaths)) {
      return refuseLaunch(`${names.join(' ')} reads the whole repository and takes no path`);
    }
    const given = paths.map((path) => resolve(launch.callerFolder, path));
    return reportRuns(
      gates.map((loaded) => ({ ...loaded, selection: { kind: 'given', paths: given } })),
      repository,
    );
  }
  if (isStaged) {
    const touchedLines = repository.listTouchedLines();
    return reportRuns(
      gates.flatMap((loaded) => {
        const selection = selectForCommit(loaded, touchedLines);
        return selection === null ? [] : [{ ...loaded, selection }];
      }),
      repository,
    );
  }
  const moment = base === undefined ? 'tree' : 'change';
  const isAsked = ({ gate }: LoadedGate): boolean => names.length > 0 || gate.judgedOn === moment;
  return reportRuns(
    gates.filter(isAsked).map((loaded) => ({ ...loaded, selection: { kind: 'all' } })),
    repository,
  );
}
