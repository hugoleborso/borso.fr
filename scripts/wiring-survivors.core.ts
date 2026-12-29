import { composeWireKey, type OwnStarts, type Position } from './changed-wires.core.ts';

interface Range {
  readonly start: Position;
  readonly end: Position;
}

interface Mutant {
  readonly mutatorName: string;
  readonly status: string;
  readonly location: Range;
  readonly coveredBy?: readonly string[];
}

interface GradedFile {
  readonly source: string;
  readonly mutants: readonly Mutant[];
}

type GradedFiles = Readonly<Record<string, GradedFile>>;

export type WiresByFile = Readonly<Record<string, OwnStarts>>;

export const LINK_MUTATOR = 'Link';

const NOTICED = 'Killed';
const NEVER_REACHED = 'NoCoverage';
const UNNOTICED: ReadonlySet<string> = new Set(['Survived', NEVER_REACHED]);

function comparePositions(first: Position, second: Position): number {
  return first.line - second.line || first.column - second.column;
}

function isNestedIn({ start, end }: Range, outer: Range): boolean {
  return comparePositions(outer.start, start) < 0 && comparePositions(end, outer.end) <= 0;
}

function shiftColumn({ line, column }: Position, by: number): Position {
  return { line, column: column + by };
}

function moveToItsName(mutant: Mutant, ownStarts: OwnStarts): Mutant {
  const { start, end } = mutant.location;
  const key = composeWireKey({
    kind: 'link',
    start: shiftColumn(start, -1),
    end: shiftColumn(end, -1),
  });
  const ownStart = ownStarts[key];
  if (mutant.mutatorName !== LINK_MUTATOR || ownStart === undefined) return mutant;
  return { ...mutant, location: { start: shiftColumn(ownStart, 1), end } };
}

function composeEvidence({ status, coveredBy = [] }: Mutant): string {
  if (coveredBy.length > 0) {
    return `${String(coveredBy.length)} test(s) call it and pass without it`;
  }
  return status === NEVER_REACHED
    ? 'no test calls it'
    : 'it runs at load, and every test passes without it';
}

function listOutermost(
  files: GradedFiles,
  wires: WiresByFile,
  isListed: (mutant: Mutant) => boolean,
  composeEnding: (mutant: Mutant) => string,
): readonly string[] {
  return Object.entries(files).flatMap(([path, { source, mutants }]) => {
    const lines = source.split('\n');
    const listed = mutants
      .filter(isListed)
      .map((mutant) => moveToItsName(mutant, wires[path] ?? {}))
      .toSorted((first, second) => comparePositions(first.location.start, second.location.start));
    const outermost = listed.filter(
      ({ location }) => !listed.some((other) => isNestedIn(location, other.location)),
    );
    const byLine = new Map(
      outermost.toReversed().map((mutant) => [mutant.location.start.line, mutant]),
    );
    return [...byLine]
      .toReversed()
      .map(
        ([line, mutant]) =>
          `${path}:${String(line)}  ${String(lines[line - 1]).trim()}  (${composeEnding(mutant)})`,
      );
  });
}

// @FollowsBlueprint core-decision
export function listUnnoticedWires(files: GradedFiles, wires: WiresByFile): readonly string[] {
  return listOutermost(files, wires, ({ status }) => UNNOTICED.has(status), composeEvidence);
}

// @FollowsBlueprint core-decision
export function listUngradedWires(files: GradedFiles, wires: WiresByFile): readonly string[] {
  return listOutermost(
    files,
    wires,
    ({ status }) => status !== NOTICED && !UNNOTICED.has(status),
    ({ status }) => status,
  );
}
