import type { PositionKey } from '@domain/position-key.core';
import type { NamedOpening } from '@/openings/types';
import { applyReplayMove, formatReplayKey, START_POSITION } from './position-replay.core';
import { listReplayedLines } from './replayed-lines.core';

export interface FoundOpening {
  openingId: string;
  openingName: string;
  lineName: string;
}

export interface FoundOpeningOfMoves extends FoundOpening {
  ply: number;
}

export interface OpeningIndex {
  readonly openingByPositionKey: ReadonlyMap<PositionKey, FoundOpening>;
  readonly deepestPly: number;
}

// @FollowsBlueprint core-projection
export function buildOpeningIndex(openings: readonly NamedOpening[]): OpeningIndex {
  const openingByPositionKey = new Map<PositionKey, FoundOpening>();
  let deepestPly = 0;
  for (const { openingId, openingName, line, lastPly } of listReplayedLines(openings)) {
    const known = openingByPositionKey.get(lastPly.positionKey);
    const isMoreExact = known === undefined || line.name.length > known.lineName.length;
    if (isMoreExact) {
      openingByPositionKey.set(lastPly.positionKey, {
        openingId,
        openingName,
        lineName: line.name,
      });
    }
    deepestPly = Math.max(deepestPly, line.movesUci.length);
  }
  return { openingByPositionKey, deepestPly };
}

export function findOpeningOfPositionKey(
  positionKey: PositionKey,
  index: OpeningIndex,
): FoundOpening | null {
  return index.openingByPositionKey.get(positionKey) ?? null;
}

export function findOpeningOfMoves(
  movesUci: readonly string[],
  index: OpeningIndex,
): FoundOpeningOfMoves | null {
  let found: FoundOpeningOfMoves | null = null;
  let position = START_POSITION;
  for (const [plyIndex, uci] of movesUci.slice(0, index.deepestPly).entries()) {
    position = applyReplayMove(position, uci);
    const opening = findOpeningOfPositionKey(formatReplayKey(position), index);
    if (opening !== null) found = { ...opening, ply: plyIndex + 1 };
  }
  return found;
}
