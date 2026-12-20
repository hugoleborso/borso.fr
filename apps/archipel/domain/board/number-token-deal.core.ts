import { type RandomDraw, shuffleWithDraw } from '@borso/shared/random/seeded-generator';
import type { HexCoordinate, NumberToken } from './board.types';
import { requireAt } from './board-graph.core';
import { areNeighbours, keyOfCoordinate } from './hex-grid.core';

// eslint-disable-next-line no-magic-numbers -- every dice total a tile can carry, in ascending order, matching the NumberToken union
export const NUMBER_TOKENS: readonly NumberToken[] = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];

const RED_BY_NUMBER_TOKEN: Readonly<Record<NumberToken, boolean>> = {
  2: false,
  3: false,
  4: false,
  5: false,
  6: true,
  8: true,
  9: false,
  10: false,
  11: false,
  12: false,
};

// @FollowsBlueprint core-lookup-table
export function isRedNumberToken(token: NumberToken): boolean {
  return RED_BY_NUMBER_TOKEN[token];
}

function extendApart(
  chosen: readonly HexCoordinate[],
  remaining: readonly HexCoordinate[],
  count: number,
): readonly HexCoordinate[] | null {
  if (chosen.length === count) return chosen;
  for (const [index, candidate] of remaining.entries()) {
    if (chosen.some((picked) => areNeighbours(picked, candidate))) continue;
    const found = extendApart([...chosen, candidate], remaining.slice(index + 1), count);
    if (found !== null) return found;
  }
  return null;
}

// @FollowsBlueprint core-decision
export function pickTilesApart(
  candidates: readonly HexCoordinate[],
  count: number,
): readonly HexCoordinate[] {
  const picked = extendApart([], candidates, count);
  if (picked === null) {
    throw new RangeError(`No ${count} tiles among ${candidates.length} stand apart`);
  }
  return picked;
}

export function dealNumberTokens(
  producingTiles: readonly HexCoordinate[],
  tokens: readonly NumberToken[],
  draw: RandomDraw,
): ReadonlyMap<string, NumberToken> {
  const redTokens = shuffleWithDraw(tokens.filter(isRedNumberToken), draw);
  const otherTokens = shuffleWithDraw(
    tokens.filter((token) => !isRedNumberToken(token)),
    draw,
  );
  const redTiles = pickTilesApart(shuffleWithDraw(producingTiles, draw), redTokens.length);
  const redKeys = new Set(redTiles.map(keyOfCoordinate));
  const otherTiles = shuffleWithDraw(
    producingTiles.filter((tile) => !redKeys.has(keyOfCoordinate(tile))),
    draw,
  );
  const tokensInOrder = [...redTokens, ...otherTokens];
  return new Map(
    [...redTiles, ...otherTiles].map((tile, index) => [
      keyOfCoordinate(tile),
      requireAt(tokensInOrder, index),
    ]),
  );
}
