export type TileId = number;
export type VertexId = number;
export type EdgeId = number;

export const RESOURCES = ['wood', 'brick', 'wheat', 'wool', 'ore'] as const;
export type Resource = (typeof RESOURCES)[number];

export const COMMODITIES = ['paper', 'cloth', 'coin'] as const;
export type Commodity = (typeof COMMODITIES)[number];

export type HandCard = Resource | Commodity;

export type HandCardCounts = Readonly<Partial<Record<HandCard, number>>>;

export const TERRAINS = [...RESOURCES, 'desert', 'sea', 'gold'] as const;
export type Terrain = (typeof TERRAINS)[number];

export type TerrainCounts = Readonly<Partial<Record<Terrain, number>>>;

// eslint-disable-next-line no-magic-numbers -- the dice totals a tile can carry, every total of two dice but the 7 that moves the blocker
export type NumberToken = 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10 | 11 | 12;

export interface HexCoordinate {
  readonly column: number;
  readonly row: number;
}

export type TileFace =
  | {
      readonly kind: 'revealed';
      readonly terrain: Terrain;
      readonly numberToken: NumberToken | null;
    }
  | { readonly kind: 'hidden' };

// @FollowsBlueprint domain-types-module
export interface Tile {
  readonly id: TileId;
  readonly coordinate: HexCoordinate;
  readonly face: TileFace;
}

export interface Vertex {
  readonly id: VertexId;
  readonly tiles: readonly TileId[];
  readonly edges: readonly EdgeId[];
  readonly neighbours: readonly VertexId[];
}

export interface Edge {
  readonly id: EdgeId;
  readonly vertices: readonly [VertexId, VertexId];
  readonly tiles: readonly TileId[];
}

export type PortTrade =
  | { readonly kind: 'generic' }
  | { readonly kind: 'resource'; readonly resource: Resource };

export interface Port {
  readonly tile: TileId;
  readonly vertices: readonly [VertexId, VertexId];
  readonly trade: PortTrade;
}

export interface Board {
  readonly tiles: readonly Tile[];
  readonly vertices: readonly Vertex[];
  readonly edges: readonly Edge[];
  readonly ports: readonly Port[];
}
