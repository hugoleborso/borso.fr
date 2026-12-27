import { parseSync } from 'oxc-parser';

export interface LineRange {
  readonly first: number;
  readonly last: number;
}

export interface FileDiff {
  readonly changed: readonly LineRange[];
  readonly hasRemovedLines: boolean;
}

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

// @FollowsBlueprint core-decision
export function isTestOf(source: string, file: string, siblings: ReadonlySet<string>): boolean {
  const tested = file.replace(/\.test\.tsx?$/u, '');
  if (tested === file) return false;
  if (tested === source.replace(/\.tsx?$/u, '')) return true;
  if (siblings.has(`${tested}.ts`) || siblings.has(`${tested}.tsx`)) return false;
  return tested.replace(/\.[^./]+(\.[^./]+)$/u, '$1') === source.replace(/\.tsx?$/u, '');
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
