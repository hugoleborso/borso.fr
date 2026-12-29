import { posix } from 'node:path';
import type { Branch, Change, Repository } from './repository.types.ts';
import type { RunnableGate } from './runner.core.ts';

export type Tree = Readonly<Record<string, string | null>>;

export interface PlantedRepository {
  readonly tree: Tree;
  readonly before?: Tree;
  readonly staged?: Tree;
  readonly onMain?: readonly string[];
  readonly ignored?: readonly string[];
  readonly branch?: Branch;
}

function dropRemoved(tree: Tree): ReadonlyMap<string, string> {
  return new Map(
    Object.entries(tree).flatMap(([path, text]) => (text === null ? [] : [[path, text] as const])),
  );
}

function compareTrees(
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
): Change[] {
  return [
    ...[...after].flatMap(([path, text]): Change[] => {
      if (!before.has(path)) return [{ kind: 'added', path }];
      return before.get(path) === text ? [] : [{ kind: 'edited', path }];
    }),
    ...[...before.keys()]
      .filter((path) => !after.has(path))
      .map((path): Change => ({ kind: 'removed', path })),
  ];
}

function readFrom(tree: ReadonlyMap<string, string>, path: string): string {
  const text = tree.get(path);
  if (text === undefined) throw new Error(`no such file, open '${path}'`);
  return text;
}

export function plantRepository(planted: PlantedRepository): Repository {
  const files = dropRemoved(planted.tree);
  const staged = dropRemoved({ ...planted.tree, ...planted.staged });
  return {
    list: (pattern) => [...files.keys()].filter((path) => pattern.test(path)),
    read: (path) => readFrom(files, path),
    readStaged: (path) => readFrom(staged, path),
    has: (path) => {
      const asked = posix.normalize(path).replace(/\/$/u, '');
      return [...files.keys()].some((file) => file === asked || file.startsWith(`${asked}/`));
    },
    ignores: (path) => planted.ignored?.includes(path) ?? false,
    isOnMain: (path) => planted.onMain?.includes(path) ?? false,
    isAddedByBranch: (path) => !(planted.onMain?.includes(path) ?? false),
    listChanges: () => compareTrees(dropRemoved(planted.before ?? {}), files),
    listTouchedLines: () => [],
    readBranch: () => planted.branch ?? { name: 'claude/demo', hasShipped: false },
    run: (command) => {
      throw new Error(`no ${command} in memory`);
    },
  };
}

export function listRefusalsOf(gate: RunnableGate, planted: PlantedRepository): string[] {
  return gate
    .run(plantRepository(planted), { kind: 'all' })
    .refusals.map(({ at, why }) => `${at}: ${why}`);
}
