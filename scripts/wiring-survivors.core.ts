interface Position {
  readonly line: number;
  readonly column: number;
}

interface Range {
  readonly start: Position;
  readonly end: Position;
}

interface Mutant {
  readonly status: string;
  readonly location: Range;
}

interface GradedFile {
  readonly source: string;
  readonly mutants: readonly Mutant[];
}

function isUnnoticed({ status }: Mutant): boolean {
  return status === 'Survived' || status === 'NoCoverage';
}

function comparePositions(first: Position, second: Position): number {
  return first.line - second.line || first.column - second.column;
}

function isNestedIn({ start, end }: Range, outer: Range): boolean {
  return comparePositions(outer.start, start) < 0 && comparePositions(end, outer.end) <= 0;
}

// @FollowsBlueprint core-decision
export function listUnnoticedWires(files: Readonly<Record<string, GradedFile>>): readonly string[] {
  return Object.entries(files).flatMap(([path, { source, mutants }]) => {
    const lines = source.split('\n');
    const ranges = mutants
      .filter(isUnnoticed)
      .map(({ location }) => location)
      .toSorted((first, second) => comparePositions(first.start, second.start));
    const outermost = ranges.filter((range) => !ranges.some((other) => isNestedIn(range, other)));
    const firstLines = new Set(outermost.map(({ start }) => start.line));
    return [...firstLines].map((line) => `${path}:${line}  ${String(lines[line - 1]).trim()}`);
  });
}
