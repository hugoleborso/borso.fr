import type { PositionKey } from '@domain/position-key.core';
import type { Line, NamedLine, NamedOpening } from '@/openings/types';
import {
  applyReplayMove,
  formatReplayKey,
  type ReplayPosition,
  START_POSITION,
} from './position-replay.core';

export interface ReplayedPly {
  readonly previous: ReplayedPly | null;
  readonly positionBefore: ReplayPosition;
  readonly moveUci: string | null;
  readonly position: ReplayPosition;
  readonly positionKey: PositionKey;
}

export interface ReplayedLine<BookLine extends NamedLine = Line> {
  readonly openingId: string;
  readonly openingName: string;
  readonly line: BookLine;
  readonly movesText: string;
  readonly lastPly: ReplayedPly;
}

const MOVE_SEPARATOR = ' ';
const START_PLY: ReplayedPly = {
  previous: null,
  positionBefore: START_POSITION,
  moveUci: null,
  position: START_POSITION,
  positionKey: formatReplayKey(START_POSITION),
};

export function countSharedPlies(left: readonly string[], right: readonly string[]): number {
  const firstDifference = left.findIndex((move, plyIndex) => move !== right[plyIndex]);
  return firstDifference === -1 ? left.length : firstDifference;
}

function appendPly(previous: ReplayedPly, uci: string): ReplayedPly {
  const position = applyReplayMove(previous.position, uci);
  return {
    previous,
    positionBefore: previous.position,
    moveUci: uci,
    position,
    positionKey: formatReplayKey(position),
  };
}

// @FollowsBlueprint core-projection
export function listReplayedLines<BookLine extends NamedLine>(
  openings: readonly NamedOpening<BookLine>[],
): ReplayedLine<BookLine>[] {
  const lines = openings
    .flatMap((opening) =>
      opening.variations.flatMap((variation) =>
        variation.lines.map((line) => ({
          openingId: opening.id,
          openingName: opening.name,
          line,
          movesText: line.movesUci.join(MOVE_SEPARATOR),
        })),
      ),
    )
    .toSorted((left, right) => (left.movesText < right.movesText ? -1 : 1));
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, no line starts with the filler, so the first line shares no move with either.
  let replayedMoves: readonly string[] = [];
  // Stryker disable next-line ArrayDeclaration: equivalent mutant, the first line shares no ply, so it cuts the filler off before reading it.
  let plies: ReplayedPly[] = [];
  return lines.map((entry) => {
    const { movesUci } = entry.line;
    const sharedPlies = countSharedPlies(movesUci, replayedMoves);
    plies = plies.slice(0, sharedPlies);
    replayedMoves = movesUci;
    let lastPly = plies.at(-1) ?? START_PLY;
    for (const uci of movesUci.slice(sharedPlies)) {
      lastPly = appendPly(lastPly, uci);
      plies.push(lastPly);
    }
    return { ...entry, lastPly };
  });
}
