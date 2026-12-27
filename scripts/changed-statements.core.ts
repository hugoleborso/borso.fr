import { parseSync } from 'oxc-parser';

export interface LineRange {
  readonly first: number;
  readonly last: number;
}

export interface FileDiff {
  readonly changed: readonly LineRange[];
  readonly hasRemovedLines: boolean;
}

const TEST_FILE = /(.*)\.test\.tsx?$/u;
const HUNK_HEADER = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gmu;

// @FollowsBlueprint core-decision
export function readDiff(diff: string): FileDiff {
  const hunks = [...diff.matchAll(HUNK_HEADER)].map(([, removed = 1, start, added = 1]) => ({
    start: Number(start),
    removed: Number(removed),
    added: Number(added),
  }));
  return {
    changed: hunks.map(({ start, added }) => ({
      first: start,
      last: added === 0 ? start + 1 : start + added - 1,
    })),
    hasRemovedLines: hunks.some(({ removed }) => removed > 0),
  };
}

type KnownFiles = Pick<ReadonlySet<string>, 'has'>;

// @FollowsBlueprint core-decision
export function listSourcesOf(file: string, files: KnownFiles): readonly string[] {
  const tested = TEST_FILE.exec(file)?.[1];
  if (tested === undefined) return [];
  const splitFrom = tested.split('.').toSpliced(-2, 1).join('.');
  return (
    [tested, splitFrom]
      .map((name) => [`${name}.ts`, `${name}.tsx`].filter((path) => files.has(path)))
      .find((sources) => sources.length > 0) ?? []
  );
}

// @FollowsBlueprint core-decision
export function listPathsToGrade(
  changed: readonly string[],
  scopes: readonly string[],
  files: KnownFiles,
): readonly string[] {
  const isInScope = (path: string): boolean =>
    scopes.length === 0 || scopes.some((scope) => path === scope || path.startsWith(`${scope}/`));
  return changed
    .map((file) => [file, ...listSourcesOf(file, files)])
    .filter((paths) => paths.some(isInScope))
    .flat();
}

function listStatements(path: string, source: string): readonly LineRange[] {
  const lineAt = (offset: number): number => source.slice(0, offset).split('\n').length;
  return parseSync(path, source).program.body.map(({ start, end }) => ({
    first: lineAt(start),
    last: lineAt(end),
  }));
}

// @FollowsBlueprint core-decision
export function listChangedStatements(
  path: string,
  source: string,
  changed: readonly LineRange[],
): readonly LineRange[] {
  return listStatements(path, source).filter(({ first, last }) =>
    changed.some((range) => range.first <= last && range.last >= first),
  );
}
