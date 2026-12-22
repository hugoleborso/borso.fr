import type { PositionKey } from '@domain/position-key.core';
import type { Opening } from '@/openings/types';
import {
  listReplayedLines,
  type ReplayedLine,
  type ReplayedPly,
} from '@/openings-lookup/replayed-lines.core';

export interface BookLine extends ReplayedLine {
  readonly lineCount: number;
  readonly trueNames: readonly string[];
  readonly parentNames: readonly string[];
  readonly isShortestOfName: boolean;
}

const NAME_PART_SEPARATOR = /[:,] /g;

export function appendToList<Key, Value>(lists: Map<Key, Value[]>, key: Key, value: Value): void {
  const list = lists.get(key);
  if (list === undefined) lists.set(key, [value]);
  else list.push(value);
}

function listParentNames(name: string): string[] {
  return [...name.matchAll(NAME_PART_SEPARATOR)].map(({ index }) => name.slice(0, index));
}

function countLinesThrough(
  lines: readonly ReplayedLine[],
  movesText: string,
  lineIndex: number,
): number {
  let endIndex = lineIndex + 1;
  while (lines[endIndex]?.movesText.startsWith(movesText) === true) endIndex += 1;
  return endIndex - lineIndex;
}

function listTrueNames(
  lastPly: ReplayedPly,
  namesByPositionKey: ReadonlyMap<PositionKey, readonly string[]>,
): string[] {
  const trueNames: string[] = [];
  for (let ply: ReplayedPly | null = lastPly; ply !== null; ply = ply.previous) {
    const names = namesByPositionKey.get(ply.positionKey);
    if (names !== undefined) trueNames.push(...names);
  }
  return trueNames;
}

// @FollowsBlueprint core-projection
export function listBookLines(openings: readonly Opening[]): BookLine[] {
  const lines = listReplayedLines(openings);
  const namesByPositionKey = new Map<PositionKey, string[]>();
  const shortestByName = new Map<string, ReplayedLine>();
  for (const replayed of lines) {
    const { name, movesUci } = replayed.line;
    appendToList(namesByPositionKey, replayed.lastPly.positionKey, name);
    const shortest = shortestByName.get(name);
    const isShorter = shortest === undefined || movesUci.length < shortest.line.movesUci.length;
    if (isShorter) shortestByName.set(name, replayed);
  }
  return lines.map((replayed, lineIndex) => ({
    ...replayed,
    lineCount: countLinesThrough(lines, replayed.movesText, lineIndex),
    trueNames: listTrueNames(replayed.lastPly, namesByPositionKey),
    parentNames: listParentNames(replayed.line.name),
    isShortestOfName: shortestByName.get(replayed.line.name) === replayed,
  }));
}
