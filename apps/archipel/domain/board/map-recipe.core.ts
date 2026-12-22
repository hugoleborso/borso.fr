import type { HexCoordinate, NumberToken, PortTrade, TerrainCounts } from './board.types';
import type { SeatCount } from '../game-settings.types';

export const MAP_SIZES = ['base', 'large'] as const;
export type MapSize = (typeof MAP_SIZES)[number];

export type NumberTokenCounts = Readonly<Partial<Record<NumberToken, number>>>;

export interface IslandOutline {
  readonly rowReach: number;
  readonly westReach: number;
  readonly eastReach: number;
}

export interface OuterIslands {
  readonly terrains: TerrainCounts;
  readonly numberTokens: NumberTokenCounts;
  readonly hiddenTiles: number;
}

export interface MapRecipe {
  readonly outline: IslandOutline;
  readonly terrains: TerrainCounts;
  readonly numberTokens: NumberTokenCounts;
  readonly portTrades: readonly PortTrade[];
  readonly outerIslands: OuterIslands;
}

const LARGEST_BASE_MAP_TABLE = 4;

const GENERIC_PORT = { kind: 'generic' } as const;
const BASE_PORT_TRADES: readonly PortTrade[] = [
  GENERIC_PORT,
  GENERIC_PORT,
  GENERIC_PORT,
  GENERIC_PORT,
  { kind: 'resource', resource: 'wood' },
  { kind: 'resource', resource: 'brick' },
  { kind: 'resource', resource: 'wheat' },
  { kind: 'resource', resource: 'wool' },
  { kind: 'resource', resource: 'ore' },
];

export const MAP_RECIPES: Readonly<Record<MapSize, MapRecipe>> = {
  base: {
    outline: { rowReach: 2, westReach: 2, eastReach: 2 },
    terrains: { wood: 4, brick: 3, wheat: 4, wool: 4, ore: 3, desert: 1 },
    numberTokens: { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 1 },
    portTrades: BASE_PORT_TRADES,
    outerIslands: {
      terrains: { wood: 1, brick: 1, wheat: 1, wool: 1, ore: 1, gold: 2 },
      numberTokens: { 3: 1, 4: 1, 5: 1, 9: 1, 10: 1, 11: 1, 12: 1 },
      hiddenTiles: 6,
    },
  },
  large: {
    outline: { rowReach: 3, westReach: 3, eastReach: 2 },
    terrains: { wood: 6, brick: 5, wheat: 6, wool: 6, ore: 5, desert: 2 },
    numberTokens: { 2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 8: 3, 9: 3, 10: 3, 11: 3, 12: 2 },
    portTrades: [...BASE_PORT_TRADES, GENERIC_PORT, { kind: 'resource', resource: 'wool' }],
    outerIslands: {
      terrains: { wood: 2, brick: 1, wheat: 2, wool: 1, ore: 1, gold: 2 },
      numberTokens: { 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 8: 1, 9: 1, 10: 1, 11: 1 },
      hiddenTiles: 8,
    },
  },
};

// @FollowsBlueprint core-decision
export function selectMapSize(seatCount: SeatCount): MapSize {
  return seatCount > LARGEST_BASE_MAP_TABLE ? 'large' : 'base';
}

export function listIslandCoordinates(outline: IslandOutline): HexCoordinate[] {
  const rows = Array.from(
    { length: outline.rowReach + 1 + outline.rowReach },
    (_, rowIndex) => rowIndex - outline.rowReach,
  );
  return rows.flatMap((row) => {
    const firstColumn = Math.max(-outline.westReach, -outline.westReach - row);
    const lastColumn = Math.min(outline.eastReach, outline.eastReach - row);
    return Array.from({ length: lastColumn - firstColumn + 1 }, (_, offset) => ({
      column: firstColumn + offset,
      row,
    }));
  });
}

export function expandCounts<TKey extends string | number>(
  counts: Readonly<Partial<Record<TKey, number>>>,
  keys: readonly TKey[],
): TKey[] {
  return keys.flatMap((key) => Array.from({ length: counts[key] ?? 0 }, () => key));
}
