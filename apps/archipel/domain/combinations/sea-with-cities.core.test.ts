import { describe, expect, it } from 'vitest';
import type { RevealedTile } from '../action.types';
import { COMMODITIES } from '../board/board.types';
import { requireTile, requireVertex } from '../board/board-graph.core';
import { isLandTile, readNumberToken } from '../board/coast.core';
import {
  CITIES_POINT_TARGET,
  makeDefender,
  withDefenders,
  withImprovement,
} from '../cities/cities-fixture.test-utils';
import type { GameState } from '../game-state.types';
import {
  act,
  makeMainPhase,
  refusalOf,
  withBuilding,
  withHand,
} from '../rules/game-fixture.test-utils';
import { readCount } from '../rules/hand.core';
import { countPublicVictoryPoints, countVictoryPoints } from '../rules/victory.core';
import {
  listHiddenTiles,
  listTilesOf,
  listVerticesOfTile,
  withSea,
} from '../sea/sea-fixture.test-utils';
import { reduceAll } from '../reduce.core';
import { getDiceFor } from './combination-fixture.test-utils';
import { checkCombinedState, playCombinationGame } from './combination-game.test-utils';
import { listBlockersBeside } from './sea-with-cities.core';

function makeSeaCities(seat = 0): GameState {
  return makeMainPhase(seat, { expansions: ['sea', 'cities'], pointTarget: CITIES_POINT_TARGET });
}

function makeRollPhase(state: GameState): GameState {
  return {
    ...state,
    phase: 'roll',
    turn: { seat: 0, number: 2, hasRolled: false, buildWindow: null },
  };
}

function findSeaTile(state: GameState): number {
  return (
    state.board.tiles.find((tile) => tile.face.kind === 'revealed' && tile.face.terrain === 'sea')
      ?.id ?? 0
  );
}

function findCoastBesidePirate(state: GameState, pirate: number): number {
  return (
    listVerticesOfTile(state, pirate).find((vertex) =>
      requireVertex(state.board, vertex).tiles.some((tile) =>
        isLandTile(requireTile(state.board, tile)),
      ),
    ) ?? 0
  );
}

// @FollowsBlueprint test-pure-unit
describe('listBlockersBeside', () => {
  it('names the blocker, the pirate, both or neither, by the tiles around the vertex', () => {
    const state = makeSeaCities();
    const pirate = findSeaTile(state);
    const atSea = withSea(state, { pirate });
    const [besideBlocker = 0] = listVerticesOfTile(state, state.blocker);
    const besidePirate = findCoastBesidePirate(state, pirate);
    const landOnly = makeMainPhase(0, { expansions: ['cities'] });
    const both = {
      ...atSea,
      blocker: requireVertex(state.board, besidePirate).tiles.find((tile) => tile !== pirate) ?? 0,
    };
    const far =
      state.board.vertices.find(
        (vertex) => !vertex.tiles.includes(state.blocker) && !vertex.tiles.includes(pirate),
      )?.id ?? 0;
    expect([
      listBlockersBeside(atSea, besideBlocker),
      listBlockersBeside(atSea, besidePirate),
      listBlockersBeside(both, besidePirate),
      listBlockersBeside(atSea, far),
      listBlockersBeside(landOnly, listVerticesOfTile(landOnly, landOnly.blocker)[0] ?? 0),
    ]).toEqual([['blocker'], ['pirate'], ['blocker', 'pirate'], [], ['blocker']]);
  });
});

describe('a defender with the sea expansion', () => {
  it('chases the pirate from a vertex beside it, and then moves only the pirate', () => {
    const state = makeSeaCities();
    const pirate = findSeaTile(state);
    const coast = findCoastBesidePirate(state, pirate);
    const guarded = withDefenders(withSea(state, { pirate }), [
      makeDefender(0, coast, { isActive: true }),
    ]);
    const chased = act(guarded, 0, { type: 'chase-blocker', defender: coast });
    expect(chased.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['pirate'] }]);
    const otherSea =
      state.board.tiles.find(
        (tile) =>
          tile.id !== pirate && tile.face.kind === 'revealed' && tile.face.terrain === 'sea',
      )?.id ?? 0;
    const landTile = listTilesOf(state, 'wheat')[0] ?? 0;
    expect(refusalOf(chased, 0, { type: 'move-blocker', blocker: 'blocker', tile: landTile })).toBe(
      'blocker-inactive',
    );
    const moved = act(chased, 0, { type: 'move-blocker', blocker: 'pirate', tile: otherSea });
    expect([moved.phase, moved.sea?.pirate]).toEqual(['main', otherSea]);
  });
});

describe('a roll with the sea and city expansions', () => {
  it('pays a city beside a rolled gold field two cards of its choice and no commodity', () => {
    const state = makeSeaCities();
    const [gold = 0] = listTilesOf(state, 'gold');
    const [corner = 0] = listVerticesOfTile(state, gold);
    const total = readNumberToken(requireTile(state.board, gold).face) ?? 0;
    const rolled = act(
      makeRollPhase(withBuilding(state, 1, corner, 'city')),
      0,
      { type: 'roll' },
      {
        dice: getDiceFor(total),
        eventDie: 'barbarians',
      },
    );
    const decision = rolled.pending.find((pending) => pending.seat === 1);
    expect([
      rolled.phase,
      decision?.kind,
      decision?.kind === 'choose-gold' ? decision.count : 0,
    ]).toEqual(['awaiting-decisions', 'choose-gold', 2]);
  });

  it('gives no aqueduct to a seat that has gold to choose, and still gives it to the others', () => {
    const state = makeSeaCities();
    const [gold = 0] = listTilesOf(state, 'gold');
    const [corner = 0] = listVerticesOfTile(state, gold);
    const total = readNumberToken(requireTile(state.board, gold).face) ?? 0;
    const scientists = withImprovement(
      withImprovement(withBuilding(state, 1, corner), 1, 'science', 3),
      2,
      'science',
      3,
    );
    const rolled = act(
      makeRollPhase(scientists),
      0,
      { type: 'roll' },
      {
        dice: getDiceFor(total),
        eventDie: 'barbarians',
      },
    );
    expect(rolled.pending).toEqual([
      { kind: 'choose-gold', seat: 1, count: 1 },
      { kind: 'choose-aqueduct-resource', seat: 2 },
    ]);
  });

  it('gives a city beside a revealed forest its paper beside its wood', () => {
    const state = makeSeaCities();
    const hidden =
      listHiddenTiles(state).find((tile) =>
        listVerticesOfTile(state, tile).some((vertex) =>
          requireVertex(state.board, vertex).tiles.some((other) =>
            isLandTile(requireTile(state.board, other)),
          ),
        ),
      ) ?? 0;
    const corner =
      listVerticesOfTile(state, hidden).find((vertex) =>
        requireVertex(state.board, vertex).tiles.some((other) =>
          isLandTile(requireTile(state.board, other)),
        ),
      ) ?? 0;
    const edge =
      requireVertex(state.board, corner).edges.find((candidate) => {
        const tiles = state.board.edges[candidate]?.tiles ?? [];
        return (
          tiles.includes(hidden) && tiles.some((tile) => isLandTile(requireTile(state.board, tile)))
        );
      }) ?? 0;
    const builder = withHand(withBuilding(state, 0, corner, 'city'), 0, { wood: 1, brick: 1 });
    const reached = listHiddenTiles(state).filter((tile) =>
      (state.board.edges[edge]?.vertices ?? []).some((vertex) =>
        listVerticesOfTile(state, tile).includes(vertex),
      ),
    );
    const revealedTiles = reached.map((tile): RevealedTile =>
      tile === hidden
        ? { tile, terrain: 'wood', numberToken: 4 }
        : { tile, terrain: 'sea', numberToken: null },
    );
    const revealed = act(builder, 0, { type: 'place-road', edge }, { revealedTiles });
    const rolled = act(
      makeRollPhase(revealed),
      0,
      { type: 'roll' },
      {
        dice: getDiceFor(4),
        eventDie: 'barbarians',
      },
    );
    expect(readCount(rolled.seats[0]?.hand ?? {}, 'paper')).toBe(1);
  });

  it('counts a metropolis and an island bonus together in the public points', () => {
    const state = makeSeaCities();
    const [corner = 0] = listVerticesOfTile(state, listTilesOf(state, 'wheat')[0] ?? 0);
    const built = withBuilding(state, 0, corner, 'city');
    const rewarded = withSea(
      {
        ...built,
        cities:
          built.cities === null
            ? null
            : { ...built.cities, metropolises: [{ track: 'trade', vertex: corner, seat: 0 }] },
      },
      { islandBonuses: [{ seat: 0, island: 1 }] },
    );
    expect(countPublicVictoryPoints(rewarded, 0)).toBe(5);
  });
});

describe('a whole classic game with the sea and city expansions', () => {
  it('plays to a winner and replays to the same state', () => {
    const game = playCombinationGame({
      settings: {
        mode: 'classic',
        expansions: ['sea', 'cities'],
        pointTarget: CITIES_POINT_TARGET,
        mapLayout: 'generated',
        mapSeed: 'combo-14',
      },
      seed: 14,
      inspect: checkCombinedState,
    });
    const winner = game.final.winner ?? -1;
    expect(countVictoryPoints(game.final, winner)).toBeGreaterThanOrEqual(CITIES_POINT_TARGET);
    expect(reduceAll(game.initial, game.records)).toEqual(game.final);
    expect(game.records.map((record) => record.action.type)).toEqual(
      expect.arrayContaining(['choose-gold', 'choose-aqueduct-resource', 'place-ship']),
    );
    expect(
      game.records.some((record) => {
        const { action } = record;
        return (
          action.type === 'trade-with-bank' &&
          COMMODITIES.some((commodity) => readCount(action.give, commodity) > 0)
        );
      }),
    ).toBe(true);
  });
});
