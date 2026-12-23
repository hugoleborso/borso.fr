import { describe, expect, it } from 'vitest';
import type { RevealedTile } from '../action.types';
import { TERRAINS } from '../board/board.types';
import { requireTile } from '../board/board-graph.core';
import { MAP_RECIPES, MAP_SIZES } from '../board/map-recipe.core';
import { IllegalStateError } from '../illegal-state.core';
import { readCount } from '../rules/hand.core';
import { makeLobby, MOMENT } from '../rules/game-fixture.test-utils';
import type { PlayContext } from '../rules/play.core';
import {
  CARDS_PAID_ON_REVEAL,
  createSeaState,
  HIDDEN_TILE_POOLS,
  listTilesToReveal,
  revealTiles,
} from './hidden-tile.core';
import { requireSea } from './sea-access.core';
import { listHiddenTiles, listVerticesOfTile, makeSeaMain } from './sea-fixture.test-utils';

const STATE = makeSeaMain();
const HIDDEN = listHiddenTiles(STATE)[0] ?? 0;
const CORNER = listVerticesOfTile(STATE, HIDDEN)[0] ?? 0;
const EDGE = STATE.board.vertices[CORNER]?.edges[0] ?? 0;
const DRY_VERTEX = 0;
const MISSING = 9999;

function contextWith(revealedTiles: readonly RevealedTile[] | null): PlayContext {
  return {
    outcome: revealedTiles === null ? null : { revealedTiles },
    at: MOMENT,
    revision: 7,
  };
}

// @FollowsBlueprint test-pure-unit
describe('createSeaState', () => {
  it('holds one face per hidden tile of the map and one token per producing face', () => {
    for (const size of MAP_SIZES) {
      const pool = HIDDEN_TILE_POOLS[size];
      const faces = TERRAINS.reduce(
        (total, terrain) => total + readCount(pool.terrains, terrain),
        0,
      );
      const producing =
        faces - readCount(pool.terrains, 'sea') - readCount(pool.terrains, 'desert');
      expect(faces).toBe(MAP_RECIPES[size].outerIslands.hiddenTiles);
      expect(pool.numberTokens).toHaveLength(producing);
      expect(pool.numberTokens.every((token) => token !== 6 && token !== 8)).toBe(true);
    }
    expect(createSeaState('large')).toEqual({
      ships: [],
      pirate: null,
      hiddenTiles: HIDDEN_TILE_POOLS.large,
      islandBonuses: [],
    });
  });

  it('is laid by the initial state only when the game turns the expansion on', () => {
    expect(makeLobby().sea).toBeNull();
    expect(makeLobby({ expansions: ['sea'] }).sea).toEqual(createSeaState('base'));
    expect(makeLobby({ expansions: ['sea'], seatCount: 6 }).sea).toEqual(createSeaState('large'));
    expect(listHiddenTiles(makeLobby({ expansions: ['sea'], seatCount: 6 }))).toHaveLength(
      MAP_RECIPES.large.outerIslands.hiddenTiles,
    );
  });
});

describe('listTilesToReveal', () => {
  it('lists the hidden tiles around the corners a placement reaches', () => {
    expect(listTilesToReveal(STATE, { type: 'place-settlement', vertex: CORNER })).toEqual([
      HIDDEN,
    ]);
    expect(listTilesToReveal(STATE, { type: 'place-road', edge: EDGE })).toContain(HIDDEN);
    expect(listTilesToReveal(STATE, { type: 'place-ship', edge: EDGE })).toContain(HIDDEN);
    expect(listTilesToReveal(STATE, { type: 'move-ship', from: 0, to: EDGE })).toContain(HIDDEN);
  });

  it('lists nothing for other actions or dry corners', () => {
    expect(listTilesToReveal(STATE, { type: 'roll' })).toEqual([]);
    expect(listTilesToReveal(STATE, { type: 'place-settlement', vertex: DRY_VERTEX })).toEqual([]);
  });

  it('throws on a spot the board lacks, so the server asks only for an accepted action', () => {
    expect(() => listTilesToReveal(STATE, { type: 'move-ship', from: EDGE, to: MISSING })).toThrow(
      RangeError,
    );
    expect(() => listTilesToReveal(STATE, { type: 'place-road', edge: MISSING })).toThrow(
      RangeError,
    );
    expect(() => listTilesToReveal(STATE, { type: 'place-settlement', vertex: MISSING })).toThrow(
      RangeError,
    );
  });

  it('sorts and keeps each tile once when the two ends of an edge share hidden tiles', () => {
    const allHidden = {
      ...STATE,
      board: {
        ...STATE.board,
        tiles: STATE.board.tiles.map((tile) => ({ ...tile, face: { kind: 'hidden' as const } })),
      },
    };
    const naiveUnion = (edge: number): number[] =>
      (STATE.board.edges[edge]?.vertices ?? []).flatMap(
        (vertex) => STATE.board.vertices[vertex]?.tiles ?? [],
      );
    const unsorted = STATE.board.edges.find((edge) => {
      const union = [...new Set(naiveUnion(edge.id))];
      return union.some((tile, index) => index > 0 && tile < (union[index - 1] ?? 0));
    });
    const edge = unsorted?.id ?? 0;
    const expected = [...new Set(naiveUnion(edge))].toSorted((left, right) => left - right);
    expect(unsorted).toBeDefined();
    expect(listTilesToReveal(allHidden, { type: 'place-road', edge })).toEqual(expected);
  });
});

describe('revealTiles', () => {
  const wood: RevealedTile = { tile: HIDDEN, terrain: 'wood', numberToken: 5 };

  it('changes nothing and needs no draw when no tile is reached', () => {
    expect(revealTiles(STATE, 0, [], contextWith(null))).toBe(STATE);
  });

  it('throws when the record lacks the draw or the face of a reached tile', () => {
    expect(() => revealTiles(STATE, 0, [HIDDEN], contextWith(null))).toThrow(IllegalStateError);
    expect(() =>
      revealTiles(STATE, 0, [HIDDEN], contextWith([{ ...wood, tile: HIDDEN + 1 }])),
    ).toThrow('lacks the face');
  });

  it('throws on a face the hidden pool cannot hold', () => {
    const faces: RevealedTile[] = [
      { tile: HIDDEN, terrain: 'ore', numberToken: 5 },
      { tile: HIDDEN, terrain: 'wood', numberToken: null },
      { tile: HIDDEN, terrain: 'wood', numberToken: 6 },
      { tile: HIDDEN, terrain: 'sea', numberToken: 5 },
    ];
    for (const face of faces) {
      expect(() => revealTiles(STATE, 0, [HIDDEN], contextWith([face]))).toThrow(
        'hidden pool cannot hold',
      );
    }
  });

  it('turns the tile face up, takes it from the pool and pays the revealer one card', () => {
    const revealed = revealTiles(STATE, 2, [HIDDEN], contextWith([wood]));
    expect(requireTile(revealed.board, HIDDEN).face).toEqual({
      kind: 'revealed',
      terrain: 'wood',
      numberToken: 5,
    });
    expect(requireSea(revealed).hiddenTiles).toEqual({
      terrains: { sea: 2, brick: 1, wool: 1, gold: 1 },
      numberTokens: [4, 9, 10],
    });
    expect(revealed.seats[2]?.hand).toEqual({ wood: CARDS_PAID_ON_REVEAL });
    expect(readCount(revealed.bank, 'wood')).toBe(readCount(STATE.bank, 'wood') - 1);
  });

  it('pays the last card the bank holds, and nothing once it is empty or for sea and gold', () => {
    const lastCard = { ...STATE, bank: { ...STATE.bank, wood: 1 } };
    expect(revealTiles(lastCard, 0, [HIDDEN], contextWith([wood])).seats[0]?.hand).toEqual({
      wood: 1,
    });
    const empty = { ...STATE, bank: { ...STATE.bank, wood: 0 } };
    expect(revealTiles(empty, 0, [HIDDEN], contextWith([wood])).seats[0]?.hand).toEqual({});
    const sea: RevealedTile = { tile: HIDDEN, terrain: 'sea', numberToken: null };
    const atSea = revealTiles(STATE, 0, [HIDDEN], contextWith([sea]));
    expect(atSea.seats[0]?.hand).toEqual({});
    expect(requireSea(atSea).hiddenTiles.numberTokens).toEqual([4, 5, 9, 10]);
    const gold: RevealedTile = { tile: HIDDEN, terrain: 'gold', numberToken: 10 };
    expect(revealTiles(STATE, 0, [HIDDEN], contextWith([gold])).seats[0]?.hand).toEqual({});
  });
});
