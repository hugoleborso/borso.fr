import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import { describe, expect, it } from 'vitest';
import type { Action, ActionRecord, RandomOutcome, RevealedTile } from '../action.types';
import { RESOURCES, TERRAINS, type NumberToken, type Terrain } from '../board/board.types';
import { scoreHarvest } from '../board/harvest-score.core';
import type { DieFace } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import {
  DEVELOPMENT_CARDS,
  type GameState,
  type PendingDecision,
  type SeatController,
} from '../game-state.types';
import { prepareAction, reduceAll, reduceRecord } from '../reduce.core';
import { prepareMoveBlocker } from '../rules/blocker.core';
import {
  act,
  listPathEdges,
  makeLobby,
  makeMainPhase,
  makeRecord,
  MOMENT,
  refusalOf,
  withBuilding,
  withHand,
} from '../rules/game-fixture.test-utils';
import { settleLongestRoad } from '../rules/award.core';
import { HAND_CARDS, readCount } from '../rules/hand.core';
import { listLegalActions } from '../rules/legal-actions.core';
import { acceptPlay, refusePlay } from '../rules/play.core';
import { selectSetupSeat } from '../rules/setup.core';
import { countPublicVictoryPoints, countVictoryPoints } from '../rules/victory.core';
import { buildSeatView } from '../views/seat-view.core';
import { listTilesToReveal } from './hidden-tile.core';
import { findIslandOfVertex } from './island.core';
import { isSeaEdge, requireSea } from './sea-access.core';
import {
  getSeaPath,
  listCoastalVertices,
  listHiddenTiles,
  listTilesOf,
  listVerticesOfTile,
  MAIN_ISLAND,
  makeSeaMain,
  withShips,
} from './sea-fixture.test-utils';
import { followSeaPlacement, listSeaCandidates, prepareSeaAction } from './sea-handlers.core';

const BASE = makeSeaMain();
const COAST = listCoastalVertices(BASE, MAIN_ISLAND)[0] ?? 0;
const PATH = getSeaPath(BASE, COAST, (vertex) => {
  const island = findIslandOfVertex(BASE.board, vertex);
  const isDry = (BASE.board.vertices[vertex]?.tiles ?? []).every(
    (tile) => BASE.board.tiles[tile]?.face.kind === 'revealed',
  );
  return island !== null && island !== MAIN_ISLAND && isDry;
});
const EDGES = listPathEdges(BASE, PATH);
const FIRST = EDGES[0] ?? 0;
const LANDFALL = PATH.at(-1) ?? 0;
const NEW_ISLAND = findIslandOfVertex(BASE.board, LANDFALL) ?? 0;
const HIDDEN = listHiddenTiles(BASE)[0] ?? 0;
const SHIP_HAND = { wood: 1, wool: 1 };
const WOOL_TILE = 30;
const NEXT_WOOL_TILE = 31;
const LAND_EDGE =
  BASE.board.edges.find(
    (edge) => edge.tiles.includes(WOOL_TILE) && edge.tiles.includes(NEXT_WOOL_TILE),
  )?.id ?? 0;
const SETTLEMENT_HAND = { wood: 1, brick: 1, wheat: 1, wool: 1 };
const ROSTER: SeatController[] = [
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
];

function shipsToLandfall(): GameState {
  const settled = withBuilding(BASE, 0, COAST);
  return withShips(settled, 0, EDGES);
}

function seven(state: GameState): GameState {
  return act(
    { ...state, phase: 'roll', turn: { seat: 0, number: 2, hasRolled: false, buildWindow: null } },
    0,
    { type: 'roll' },
    { dice: [3, 4] },
  );
}

// @FollowsBlueprint test-pure-unit
describe('prepareSeaAction', () => {
  it('refuses every sea action in a game without the expansion', () => {
    const classic = makeMainPhase();
    expect(prepareSeaAction(classic, 0, { type: 'place-ship', edge: FIRST }).refusal).toBe(
      'wrong-phase',
    );
    expect(
      prepareSeaAction(classic, 0, { type: 'move-ship', from: FIRST, to: FIRST }).refusal,
    ).toBe('wrong-phase');
    expect(prepareSeaAction(classic, 0, { type: 'choose-gold', resources: {} }).refusal).toBe(
      'wrong-phase',
    );
  });

  it('hands each sea action to its rule', () => {
    expect(prepareSeaAction(BASE, 0, { type: 'place-ship', edge: FIRST }).refusal).toBe(
      'not-connected-to-network',
    );
    expect(prepareSeaAction(BASE, 0, { type: 'move-ship', from: FIRST, to: FIRST }).refusal).toBe(
      'spot-not-legal',
    );
    expect(prepareSeaAction(BASE, 0, { type: 'choose-gold', resources: {} }).refusal).toBe(
      'wrong-phase',
    );
  });
});

describe('followSeaPlacement', () => {
  it('passes a refused play and every play of a game without the expansion unchanged', () => {
    const refused = refusePlay('spot-taken');
    const action: Action = { type: 'place-settlement', vertex: COAST };
    expect(followSeaPlacement(BASE, 0, action, refused)).toBe(refused);
    const accepted = acceptPlay(() => BASE);
    expect(followSeaPlacement(makeMainPhase(), 0, action, accepted)).toBe(accepted);
  });

  it('gives no island bonus for a setup settlement or an action that is not a settlement', () => {
    const setup = { ...BASE, phase: 'setup' as const };
    const placed = followSeaPlacement(
      setup,
      0,
      { type: 'place-settlement', vertex: LANDFALL },
      acceptPlay(() => setup),
    );
    expect(
      requireSea(placed.apply({ outcome: null, at: MOMENT, revision: 1 })).islandBonuses,
    ).toEqual([]);
    const road = followSeaPlacement(
      BASE,
      0,
      { type: 'place-road', edge: FIRST },
      acceptPlay(() => BASE),
    );
    expect(road.apply({ outcome: null, at: MOMENT, revision: 1 })).toBe(BASE);
  });
});

describe('the sea expansion through the reducer', () => {
  it('lets a ship extend the network, so a settlement lands on a new island and scores', () => {
    const ready = settleLongestRoad(withHand(shipsToLandfall(), 0, SETTLEMENT_HAND));
    const before = countPublicVictoryPoints(ready, 0);
    const landed = act(ready, 0, { type: 'place-settlement', vertex: LANDFALL });
    expect(requireSea(landed).islandBonuses).toEqual([{ seat: 0, island: NEW_ISLAND }]);
    expect(countPublicVictoryPoints(landed, 0)).toBe(before + 2);
    expect(countVictoryPoints(landed, 0)).toBe(before + 2);
    expect(buildSeatView(landed, { kind: 'spectator' }).seats[0]?.publicVictoryPoints).toBe(
      before + 2,
    );
  });

  it('gives no bonus for a settlement on an island the seat already builds on', () => {
    const elsewhere =
      BASE.board.vertices.find(
        (vertex) =>
          findIslandOfVertex(BASE.board, vertex.id) === NEW_ISLAND &&
          vertex.id !== LANDFALL &&
          !vertex.neighbours.includes(LANDFALL),
      )?.id ?? 0;
    const ready = withHand(withBuilding(shipsToLandfall(), 0, elsewhere), 0, SETTLEMENT_HAND);
    const landed = act(ready, 0, { type: 'place-settlement', vertex: LANDFALL });
    expect(requireSea(landed).islandBonuses).toEqual([]);
  });

  it('lets a road start from a ship end, and keeps a road off an edge a ship holds', () => {
    const roads = { wood: 2, brick: 2 };
    const shipped = withHand(shipsToLandfall(), 0, roads);
    expect(refusalOf(shipped, 0, { type: 'place-road', edge: FIRST })).toBe('spot-taken');
    const ashore = BASE.board.vertices[LANDFALL]?.edges.find((edge) => !EDGES.includes(edge)) ?? 0;
    expect(refusalOf(shipped, 0, { type: 'place-road', edge: ashore })).toBeNull();
    const withoutShips = withHand(withBuilding(BASE, 0, COAST), 0, roads);
    expect(refusalOf(withoutShips, 0, { type: 'place-road', edge: ashore })).toBe(
      'not-connected-to-network',
    );
  });

  it('reveals a hidden tile the network reaches, with the face the server drew', () => {
    const corner =
      listVerticesOfTile(BASE, HIDDEN).find(
        (vertex) => findIslandOfVertex(BASE.board, vertex) === null,
      ) ?? 0;
    const path = getSeaPath(BASE, COAST, (vertex) => vertex === corner);
    const ships = listPathEdges(BASE, path);
    const almost = withHand(
      withShips(withBuilding(BASE, 0, COAST), 0, ships.slice(0, -1)),
      0,
      SHIP_HAND,
    );
    const last = ships.at(-1) ?? 0;
    const action: Action = { type: 'place-ship', edge: last };
    const tiles = listTilesToReveal(almost, action);
    expect(tiles).toContain(HIDDEN);
    expect(() => act(almost, 0, action)).toThrow('lacks the outcome revealedTiles');
    const faces: RevealedTile[] = tiles.map((tile, index) => ({
      tile,
      terrain: index === 0 ? 'wool' : 'sea',
      numberToken: index === 0 ? 4 : null,
    }));
    const revealed = act(almost, 0, action, { revealedTiles: faces });
    expect(revealed.board.tiles[HIDDEN]?.face).toEqual({
      kind: 'revealed',
      terrain: 'wool',
      numberToken: 4,
    });
    expect(revealed.seats[0]?.hand).toEqual({ wool: 1 });
  });

  it('offers the pirate beside the blocker after a seven, and only in a sea game', () => {
    const classic = act(
      {
        ...makeMainPhase(),
        phase: 'roll',
        turn: { seat: 0, number: 2, hasRolled: false, buildWindow: null },
      },
      0,
      { type: 'roll' },
      { dice: [3, 4] },
    );
    expect(classic.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }]);
    const rolled = seven(BASE);
    expect(rolled.pending).toEqual([
      { kind: 'move-blocker', seat: 0, blockers: ['blocker', 'pirate'] },
    ]);
    const seaTile = listTilesOf(BASE, 'sea')[0] ?? 0;
    const moved = act(rolled, 0, { type: 'move-blocker', blocker: 'pirate', tile: seaTile });
    expect(requireSea(moved).pirate).toBe(seaTile);
    expect(moved.blocker).toBe(BASE.blocker);
    expect(moved.phase).toBe('main');
    const land = listTilesOf(BASE, 'wood')[0] ?? 0;
    expect(
      act(seven(BASE), 0, { type: 'move-blocker', blocker: 'blocker', tile: land }).blocker,
    ).toBe(land);
  });

  it('hands the pirate to the sea rules, so the land blocker rule never moves it', () => {
    const rolled = seven(BASE);
    const seaTile = listTilesOf(BASE, 'sea')[0] ?? 0;
    expect(prepareMoveBlocker(rolled, 0, 'pirate', seaTile).refusal).toBe('blocker-inactive');
    expect(
      prepareAction(rolled, 0, { type: 'move-blocker', blocker: 'pirate', tile: seaTile }).refusal,
    ).toBeNull();
  });

  it('pays a rolled gold field as the choice of the seat beside it', () => {
    const gold = listTilesOf(BASE, 'gold')[0] ?? 0;
    const token = BASE.board.tiles[gold]?.face;
    const total = token?.kind === 'revealed' ? (token.numberToken ?? 0) : 0;
    const beside = withBuilding(BASE, 1, listVerticesOfTile(BASE, gold)[0] ?? 0);
    const first = Math.min(total - 1, 6);
    const dice: [DieFace, DieFace] = [toFace(first), toFace(total - first)];
    const rolled = act(
      {
        ...beside,
        phase: 'roll',
        turn: { seat: 0, number: 2, hasRolled: false, buildWindow: null },
      },
      0,
      { type: 'roll' },
      { dice },
    );
    expect(rolled.pending).toEqual([{ kind: 'choose-gold', seat: 1, count: 1 }]);
    expect(listLegalActions(rolled, 1)).toHaveLength(RESOURCES.length);
    const chosen = act(rolled, 1, { type: 'choose-gold', resources: { ore: 1 } });
    expect(chosen.seats[1]?.hand).toEqual({ ore: 1 });
    expect(chosen.phase).toBe('main');
  });
});

describe('listSeaCandidates', () => {
  it('lists nothing in a game without the expansion', () => {
    expect(listSeaCandidates(makeMainPhase(), 0)).toEqual([]);
  });

  it('lists every sea edge for a ship, every move of an own open ship and every pirate tile', () => {
    const seaEdges = BASE.board.edges.filter((edge) => isSeaEdge(BASE.board, edge.id));
    const closed = withShips(
      withShips(withBuilding(BASE, 0, COAST), 0, [FIRST, EDGES[1] ?? 0]),
      1,
      [EDGES[2] ?? 0],
    );
    const candidates = listSeaCandidates(closed, 0);
    const count = (type: Action['type']): number =>
      candidates.filter((action) => action.type === type).length;
    expect(seaEdges.length).toBeLessThan(BASE.board.edges.length);
    expect(count('place-ship')).toBe(seaEdges.length);
    expect(candidates).not.toContainEqual({ type: 'place-ship', edge: LAND_EDGE });
    expect(count('move-ship')).toBe(seaEdges.length);
    expect(candidates).toContainEqual({ type: 'move-ship', from: EDGES[1], to: EDGES[3] });
    expect(candidates).not.toContainEqual({ type: 'move-ship', from: FIRST, to: EDGES[3] });
    expect(count('move-blocker')).toBe(BASE.board.tiles.length);
    expect(candidates).toContainEqual({ type: 'move-blocker', blocker: 'pirate', tile: 0 });
    expect(count('choose-gold')).toBe(0);
  });

  it('lists each way to pick the gold count from the five resources, for the seat asked only', () => {
    const steal: PendingDecision = { kind: 'steal', seat: 1, victims: [0] };
    const gold: PendingDecision = { kind: 'choose-gold', seat: 1, count: 2 };
    const state: GameState = { ...BASE, phase: 'awaiting-decisions', pending: [steal, gold] };
    const choices = listSeaCandidates(state, 1).filter((action) => action.type === 'choose-gold');
    expect(choices).toHaveLength(15);
    expect(choices).toContainEqual({ type: 'choose-gold', resources: { ore: 2 } });
    expect(choices).toContainEqual({ type: 'choose-gold', resources: { wood: 1, ore: 1 } });
    expect(listSeaCandidates(state, 0).filter((action) => action.type === 'choose-gold')).toEqual(
      [],
    );
    const poor = { ...state, pending: [gold], bank: { wheat: 1 } };
    expect(listLegalActions(poor, 1)).toEqual([{ type: 'choose-gold', resources: { wheat: 1 } }]);
  });
});

describe('what a seat sees of the sea', () => {
  it('lists the legal ship actions and never shows a hidden tile or the hidden pool', () => {
    const state = withHand(withBuilding(BASE, 0, COAST), 0, SHIP_HAND);
    const view = buildSeatView(state, { kind: 'seat', seat: 0 });
    expect(view.legalActions).toContainEqual({ type: 'place-ship', edge: FIRST });
    expect(view.sea).toEqual({ ships: [], pirate: null, islandBonuses: [] });
    expect(view.board.tiles[HIDDEN]?.face).toEqual({ kind: 'hidden' });
    expect(JSON.stringify(view)).not.toContain('numberTokens');
    expect(view.deckCounts.hiddenTiles).toBe(listHiddenTiles(BASE).length);
  });
});

function toFace(value: number): DieFace {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5 ? value : 6;
}

const DIE_FACES = 6;
const MOST_RECORDS_IN_A_GAME = 6000;

interface Move {
  readonly seat: SeatIndex;
  readonly action: Action;
  readonly outcome: RandomOutcome | null;
}

function rollDie(draw: RandomDraw): DieFace {
  return toFace(Math.floor(draw() * DIE_FACES) + 1);
}

function pick<TItem>(items: readonly TItem[], draw: RandomDraw): TItem | undefined {
  return items[Math.floor(draw() * items.length)];
}

function drawRevealedTiles(
  state: GameState,
  action: Action,
  draw: RandomDraw,
): RandomOutcome | null {
  const tiles = listTilesToReveal(state, action);
  if (tiles.length === 0) return null;
  let pool = requireSea(state).hiddenTiles;
  const revealedTiles = tiles.map((tile): RevealedTile => {
    const faces = TERRAINS.flatMap((terrain) =>
      Array.from({ length: readCount(pool.terrains, terrain) }, (): Terrain => terrain),
    );
    const terrain = pick(faces, draw) ?? 'sea';
    const isProducing = terrain !== 'sea' && terrain !== 'desert';
    const numberToken: NumberToken | null = isProducing
      ? (pick(pool.numberTokens, draw) ?? null)
      : null;
    const tokenIndex = pool.numberTokens.findIndex((token) => token === numberToken);
    pool = {
      terrains: { ...pool.terrains, [terrain]: readCount(pool.terrains, terrain) - 1 },
      numberTokens: pool.numberTokens.filter((_, index) => index !== tokenIndex),
    };
    return { tile, terrain, numberToken };
  });
  return { revealedTiles };
}

function drawDevelopmentCard(state: GameState, draw: RandomDraw): RandomOutcome {
  const deck = DEVELOPMENT_CARDS.flatMap((card) =>
    Array.from({ length: readCount(state.decks.developmentCards, card) }, () => card),
  );
  return { developmentCard: pick(deck, draw) ?? 'knight' };
}

function isNewIsland(state: GameState, seat: SeatIndex, action: Action): boolean {
  if (action.type !== 'place-settlement') return false;
  const island = findIslandOfVertex(state.board, action.vertex);
  return !state.buildings.some(
    (building) =>
      building.seat === seat && findIslandOfVertex(state.board, building.vertex) === island,
  );
}

function selectByPriority(
  state: GameState,
  seat: SeatIndex,
  legal: readonly Action[],
  draw: RandomDraw,
): Action {
  const byType = (type: Action['type']): Action | undefined =>
    legal.find((action) => action.type === type);
  const settlements = legal.filter((action) => action.type === 'place-settlement');
  const bestSettlement =
    settlements.find((action) => isNewIsland(state, seat, action)) ??
    settlements.toSorted(
      (left, right) =>
        scoreHarvest(state.board, right.vertex) - scoreHarvest(state.board, left.vertex),
    )[0];
  const hand = state.seats[seat]?.hand ?? {};
  const scarcest = RESOURCES.toSorted(
    (left, right) => readCount(hand, left) - readCount(hand, right),
  )[0];
  const bankTrade = legal.find(
    (action) =>
      action.type === 'trade-with-bank' && readCount(action.receive, scarcest ?? 'ore') > 0,
  );
  const ships = legal.filter((action) => action.type === 'place-ship');
  const pirate = legal.find(
    (action) => action.type === 'move-blocker' && action.blocker === 'pirate',
  );
  return (
    (draw() < 0.5 ? pirate : undefined) ??
    byType('choose-gold') ??
    byType('place-city') ??
    bestSettlement ??
    (settlements.length === 0 ? pick(ships, draw) : undefined) ??
    (draw() < 0.3 ? byType('move-ship') : undefined) ??
    (settlements.length === 0 ? byType('place-road') : undefined) ??
    byType('buy-development-card') ??
    legal.find(
      (action) => action.type === 'play-development-card' && action.card.kind !== 'monopoly',
    ) ??
    bankTrade ??
    byType('end-turn') ??
    byType('roll') ??
    legal[0] ?? { type: 'end-turn' }
  );
}

function chooseMove(state: GameState, draw: RandomDraw): Move {
  const decision = state.pending[0];
  if (decision?.kind === 'discard') {
    const hand = state.seats[decision.seat]?.hand ?? {};
    const cards = HAND_CARDS.reduce<Record<string, number>>((chosen, card) => {
      const left = decision.count - Object.values(chosen).reduce((sum, count) => sum + count, 0);
      return { ...chosen, [card]: Math.min(left, readCount(hand, card)) };
    }, {});
    return { seat: decision.seat, action: { type: 'discard', cards }, outcome: null };
  }
  if (decision?.kind === 'steal') {
    const victim = decision.victims[0] ?? 0;
    const card =
      HAND_CARDS.find((held) => readCount(state.seats[victim]?.hand ?? {}, held) > 0) ?? 'wood';
    return {
      seat: decision.seat,
      action: { type: 'steal', victim },
      outcome: { stolenCards: [{ victim, card }] },
    };
  }
  const seat =
    decision?.seat ?? (state.setup === null ? (state.turn?.seat ?? 0) : selectSetupSeat(state));
  const action = selectByPriority(state, seat, listLegalActions(state, seat), draw);
  if (action.type === 'roll')
    return { seat, action, outcome: { dice: [rollDie(draw), rollDie(draw)] } };
  if (action.type === 'buy-development-card')
    return { seat, action, outcome: drawDevelopmentCard(state, draw) };
  return { seat, action, outcome: drawRevealedTiles(state, action, draw) };
}

function playScriptedSeaGame(seed: number): {
  readonly initial: GameState;
  readonly records: ActionRecord[];
  readonly final: GameState;
} {
  const draw = mulberry32(seed);
  const initial = makeLobby({
    expansions: ['sea'],
    mapLayout: 'generated',
    mapSeed: `sea-${seed}`,
  });
  const records: ActionRecord[] = [
    makeRecord(
      initial,
      { kind: 'clock' },
      { type: 'game-started', roster: ROSTER },
      { firstSeat: 0 },
    ),
  ];
  let state = reduceAll(initial, records);
  while (state.winner === null && records.length < MOST_RECORDS_IN_A_GAME) {
    const move = chooseMove(state, draw);
    const record = makeRecord(state, { kind: 'seat', seat: move.seat }, move.action, move.outcome);
    const reduced = reduceRecord(state, record);
    if (reduced.kind === 'refused')
      throw new Error(`Scripted ${move.action.type} refused: ${reduced.refusal}`);
    records.push(record);
    state = reduced.state;
  }
  return { initial, records, final: state };
}

describe('a scripted sea game', () => {
  it('plays from the first placement to a winner and replays to the same state', () => {
    const { initial, records, final } = playScriptedSeaGame(6);
    const types = new Set(records.map((record) => record.action.type));
    expect(final.winner).not.toBeNull();
    expect(countVictoryPoints(final, final.winner ?? 0)).toBeGreaterThanOrEqual(
      final.settings.pointTarget,
    );
    expect([...types]).toEqual(expect.arrayContaining(['place-ship', 'move-ship', 'choose-gold']));
    expect(records.some((record) => (record.outcome?.revealedTiles?.length ?? 0) > 0)).toBe(true);
    expect(requireSea(final).islandBonuses.length).toBeGreaterThan(0);
    expect(
      records.some(
        (record) => record.action.type === 'move-blocker' && record.action.blocker === 'pirate',
      ),
    ).toBe(true);
    expect(reduceAll(initial, records)).toEqual(final);
  });
});
