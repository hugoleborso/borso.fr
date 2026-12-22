import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import type {
  Action,
  ActionRecord,
  Actor,
  DevelopmentCardPlay,
  ProgressCardDraw,
  RandomOutcome,
  RevealedTile,
  ServerEvent,
} from '../action.types';
import {
  type EdgeId,
  type HandCard,
  type NumberToken,
  RESOURCES,
  type Terrain,
  TERRAINS,
} from '../board/board.types';
import { scoreHarvest } from '../board/harvest-score.core';
import { listCitiesCandidates } from '../cities/cities-candidates.core';
import { EVENT_DIE_SIDES } from '../cities/cities-setup.core';
import { PROGRESS_CARDS, type ProgressCardKind } from '../cities/cities.types';
import { listProgressDrawers, readRedDie } from '../cities/progress-draw.core';
import type { DicePair, DieFace } from '../dice.types';
import type { GameSettings, SeatIndex } from '../game-settings.types';
import { DEVELOPMENT_CARDS, type GameState, type PendingDecision } from '../game-state.types';
import { prepareAction, reduceRecord } from '../reduce.core';
import { addSeconds } from '../rules/deadline.core';
import { makeLobby, MOMENT } from '../rules/game-fixture.test-utils';
import { HAND_CARDS, readCount } from '../rules/hand.core';
import { listLegalActions } from '../rules/legal-actions.core';
import { selectSetupSeat } from '../rules/setup.core';
import { computeTradeRates } from '../rules/trade-rate.core';
import { listTilesToReveal } from '../sea/hidden-tile.core';
import { findIslandOfVertex } from '../sea/island.core';
import { listShipEdges } from '../sea/sea-access.core';
import { listSeaCandidates } from '../sea/sea-handlers.core';
import { buildSeatView } from '../views/seat-view.core';
import type { Viewer } from '../views/seat-view.types';

const SEATS = 3;
const DIE_FACES = 6;
const MOST_RECORDS = 4000;
const ACTIONS_PER_SEAT_PER_INTERVAL = 3;
const ACTIONS_PER_TURN = 8;
const BARBARIANS_CLOSE = 4;
const SHIP_MOVE_SHARE = 0.3;

export interface CombinationGame {
  readonly initial: GameState;
  readonly records: readonly ActionRecord[];
  readonly final: GameState;
  readonly seen: readonly GameState[];
}

interface Move {
  readonly actor: Actor;
  readonly action: Action | ServerEvent;
  readonly outcome: RandomOutcome | null;
  readonly occurredAt: string;
}

function rollDie(draw: RandomDraw): DieFace {
  const face = Math.floor(draw() * DIE_FACES) + 1;
  return face === 1 || face === 2 || face === 3 || face === 4 || face === 5 ? face : 6;
}

function pick<TItem>(items: readonly TItem[], draw: RandomDraw): TItem | undefined {
  return items[Math.floor(draw() * items.length)];
}

function asRollerTurn(state: GameState): GameState {
  if (state.rush === null) return state;
  const seat = state.rush.nextBlockerMover;
  return {
    ...state,
    turn: { seat, number: 0, hasRolled: true, buildWindow: null },
  };
}

function drawRoll(state: GameState, draw: RandomDraw): RandomOutcome {
  const rolled: DicePair = [rollDie(draw), rollDie(draw)];
  const dice = state.cities?.chosenDice ?? rolled;
  if (state.cities === null) return { dice };
  const eventDie = pick(EVENT_DIE_SIDES, draw) ?? 'barbarians';
  if (eventDie === 'barbarians') return { dice, eventDie };
  const deck: Partial<Record<ProgressCardKind, number>> = {
    ...state.cities.progressDecks[eventDie],
  };
  const progressCards: ProgressCardDraw[] = [];
  for (const seat of listProgressDrawers(asRollerTurn(state), eventDie, readRedDie(dice))) {
    const cards = PROGRESS_CARDS[eventDie].flatMap((card: ProgressCardKind) =>
      Array.from({ length: readCount(deck, card) }, () => card),
    );
    const card = pick(cards, draw);
    if (card !== undefined) {
      progressCards.push({ seat, card });
      deck[card] = readCount(deck, card) - 1;
    }
  }
  return { dice, eventDie, progressCards };
}

function drawRevealedTiles(state: GameState, action: Action, draw: RandomDraw): RevealedTile[] {
  if (state.sea === null) return [];
  let pool = state.sea.hiddenTiles;
  return listTilesToReveal(state, action).map((tile): RevealedTile => {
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
      terrains: {
        ...pool.terrains,
        [terrain]: readCount(pool.terrains, terrain) - 1,
      },
      numberTokens: pool.numberTokens.filter((_, index) => index !== tokenIndex),
    };
    return { tile, terrain, numberToken };
  });
}

function drawActionOutcome(
  state: GameState,
  action: Action,
  draw: RandomDraw,
): RandomOutcome | null {
  const revealedTiles = drawRevealedTiles(state, action, draw);
  const reveal: RandomOutcome = revealedTiles.length === 0 ? {} : { revealedTiles };
  if (action.type === 'roll') return drawRoll(state, draw);
  if (action.type === 'buy-development-card') {
    const deck = DEVELOPMENT_CARDS.flatMap((card) =>
      Array.from({ length: readCount(state.decks.developmentCards, card) }, () => card),
    );
    return { ...reveal, developmentCard: pick(deck, draw) ?? 'knight' };
  }
  return revealedTiles.length === 0 ? null : reveal;
}

function isNewIsland(state: GameState, seat: SeatIndex, action: Action): boolean {
  if (action.type !== 'place-settlement' || state.sea === null) return false;
  const island = findIslandOfVertex(state.board, action.vertex);
  return !state.buildings.some(
    (building) =>
      building.seat === seat && findIslandOfVertex(state.board, building.vertex) === island,
  );
}

type SettlementAction = Extract<Action, { readonly type: 'place-settlement' }>;

function listDevelopmentCardCandidates(): Action[] {
  const pairs = RESOURCES.flatMap((first, index) =>
    RESOURCES.slice(index).map((second): DevelopmentCardPlay => ({
      kind: 'year-of-plenty',
      resources: [first, second],
    })),
  );
  const plays: DevelopmentCardPlay[] = [{ kind: 'knight' }, { kind: 'road-building' }, ...pairs];
  return plays.map((card): Action => ({ type: 'play-development-card', card }));
}

function listBuildCandidates(state: GameState, seat: SeatIndex, scarcest: HandCard): Action[] {
  const rates = computeTradeRates(state, seat);
  const cards = state.cities === null ? RESOURCES : HAND_CARDS;
  return [
    ...state.buildings.map((building): Action => ({
      type: 'place-city',
      vertex: building.vertex,
    })),
    ...listCitiesCandidates(state),
    ...listSeaCandidates(state, seat),
    { type: 'buy-development-card' },
    ...listDevelopmentCardCandidates(),
    ...cards.map((give): Action => ({
      type: 'trade-with-bank',
      give: { [give]: rates[give] },
      receive: { [scarcest]: 1 },
    })),
  ];
}

function selectBuild(state: GameState, seat: SeatIndex, draw: RandomDraw): Action | undefined {
  const isLegal = (action: Action): boolean => prepareAction(state, seat, action).refusal === null;
  const hand = state.seats[seat]?.hand ?? {};
  const scarcest =
    RESOURCES.toSorted((left, right) => readCount(hand, left) - readCount(hand, right))[0] ?? 'ore';
  const candidates = listBuildCandidates(state, seat, scarcest);
  const byType = (type: Action['type']): Action | undefined =>
    candidates.find((action) => action.type === type && isLegal(action));
  const networkEdges = [
    ...state.roads.filter((road) => road.seat === seat).map((road) => road.edge),
    ...listShipEdges(state, seat),
  ];
  const networkVertices = new Set(
    networkEdges.flatMap((edge) => state.board.edges[edge]?.vertices ?? []),
  );
  const ownVertices = new Set([
    ...networkVertices,
    ...state.buildings
      .filter((building) => building.seat === seat)
      .map((building) => building.vertex),
  ]);
  const isOnOwnNetwork = (edge: EdgeId): boolean =>
    (state.board.edges[edge]?.vertices ?? []).some((vertex) => ownVertices.has(vertex));
  const settlements = state.board.vertices
    .filter((vertex) => networkVertices.has(vertex.id))
    .map((vertex): SettlementAction => ({
      type: 'place-settlement',
      vertex: vertex.id,
    }))
    .filter(isLegal);
  const bestSettlement =
    settlements.find((action) => isNewIsland(state, seat, action)) ??
    settlements.toSorted(
      (left, right) =>
        scoreHarvest(state.board, right.vertex) - scoreHarvest(state.board, left.vertex),
    )[0];
  const isBarbarianClose = (state.cities?.barbarianPosition ?? 0) >= BARBARIANS_CLOSE;
  const defence = isBarbarianClose
    ? (byType('activate-defender') ?? byType('build-defender'))
    : undefined;
  const hasNoSpot = settlements.length === 0;
  return (
    byType('place-city') ??
    byType('improve-city') ??
    bestSettlement ??
    defence ??
    candidates.find(
      (action) =>
        action.type === 'play-progress-card' &&
        action.card.kind !== 'blocker-sweep' &&
        isLegal(action),
    ) ??
    byType('build-city-wall') ??
    (hasNoSpot
      ? pick(
          candidates.filter(
            (action) =>
              action.type === 'place-ship' && isOnOwnNetwork(action.edge) && isLegal(action),
          ),
          draw,
        )
      : undefined) ??
    (draw() < SHIP_MOVE_SHARE ? byType('move-ship') : undefined) ??
    (hasNoSpot
      ? state.board.edges
          .filter((edge) => isOnOwnNetwork(edge.id))
          .map((edge): Action => ({ type: 'place-road', edge: edge.id }))
          .find(isLegal)
      : undefined) ??
    byType('buy-development-card') ??
    byType('play-development-card') ??
    byType('trade-with-bank')
  );
}

function decide(state: GameState, decision: PendingDecision, draw: RandomDraw): Move {
  const actor: Actor = { kind: 'seat', seat: decision.seat };
  if (decision.kind === 'discard') {
    const hand = state.seats[decision.seat]?.hand ?? {};
    const cards = HAND_CARDS.reduce<Record<string, number>>((chosen, card) => {
      const left = decision.count - Object.values(chosen).reduce((sum, count) => sum + count, 0);
      return { ...chosen, [card]: Math.min(left, readCount(hand, card)) };
    }, {});
    return {
      actor,
      action: { type: 'discard', cards },
      outcome: null,
      occurredAt: MOMENT,
    };
  }
  if (decision.kind === 'steal') {
    const victim = pick(decision.victims, draw) ?? 0;
    const card =
      HAND_CARDS.find((held) => readCount(state.seats[victim]?.hand ?? {}, held) > 0) ?? 'wood';
    return {
      actor,
      action: { type: 'steal', victim },
      outcome: { stolenCards: [{ victim, card }] },
      occurredAt: MOMENT,
    };
  }
  const legal = listLegalActions(state, decision.seat);
  const action = pick(legal, draw);
  if (action === undefined) throw new Error(`No legal action for the ${decision.kind} decision`);
  return {
    actor,
    action,
    outcome: drawRewardOutcome(state, decision.seat, action, draw),
    occurredAt: MOMENT,
  };
}

function drawRewardOutcome(
  state: GameState,
  seat: SeatIndex,
  action: Action,
  draw: RandomDraw,
): RandomOutcome | null {
  if (action.type !== 'choose-progress-reward' || state.cities === null) return null;
  const deck = state.cities.progressDecks[action.track];
  const cards = PROGRESS_CARDS[action.track].flatMap((card: ProgressCardKind) =>
    Array.from({ length: readCount(deck, card) }, () => card),
  );
  return {
    progressCards: [{ seat, card: pick(cards, draw) ?? 'double-wheat' }],
  };
}

const VIEW_CHECK_EVERY = 40;

function checkDecisionsCanBeAnswered(state: GameState): void {
  state.pending
    .filter((decision) => decision.kind !== 'discard')
    .forEach((decision) => {
      if (listLegalActions(state, decision.seat).length === 0) {
        throw new Error(`Seat ${decision.seat} has no legal answer to its ${decision.kind}`);
      }
    });
}

function checkViewHidesSecrets(state: GameState, viewer: Viewer): void {
  const view = buildSeatView(state, viewer);
  const text = JSON.stringify(view);
  const leaks = [
    text.includes('"hiddenTiles":{'),
    text.includes('progressDecks'),
    (view.cities?.seats ?? []).some((current) => 'progressCards' in current),
    view.seats.some((current) => 'hand' in current || 'developmentCards' in current),
    view.board.tiles.some((tile) => tile.face.kind === 'hidden' && 'terrain' in tile.face),
    viewer.kind === 'seat' && view.ownHand?.hand !== state.seats[viewer.seat]?.hand,
    viewer.kind === 'spectator' && view.ownHand !== null,
  ];
  if (leaks.some(Boolean)) {
    throw new Error(`The view of ${JSON.stringify(viewer)} leaks at revision ${state.revision}`);
  }
}

export function checkCombinedState(state: GameState): void {
  checkDecisionsCanBeAnswered(state);
  if (state.revision % VIEW_CHECK_EVERY !== 0 && state.winner === null) return;
  const viewers: Viewer[] = [
    { kind: 'spectator' },
    ...state.seats.map((current): Viewer => ({
      kind: 'seat',
      seat: current.seat,
    })),
  ];
  viewers.forEach((viewer) => {
    checkViewHidesSecrets(state, viewer);
  });
}

export interface CombinationGameOptions {
  readonly settings: Partial<GameSettings>;
  readonly seed: number;
  readonly inspect: (state: GameState) => void;
}

// @FollowsBlueprint test-fixtures-object-mother
export function playCombinationGame(options: CombinationGameOptions): CombinationGame {
  const draw = mulberry32(options.seed);
  const initial = makeLobby({ seatCount: SEATS, ...options.settings });
  const records: ActionRecord[] = [];
  const seen: GameState[] = [];
  let state = initial;
  let second = 0;
  const tick = (): string => {
    second += 1;
    return addSeconds(MOMENT, second);
  };
  const commit = (move: Move): void => {
    const record: ActionRecord = {
      revision: state.revision + 1,
      actor: move.actor,
      action: move.action,
      outcome: move.outcome,
      at: move.actor.kind === 'clock' || state.rush === null ? move.occurredAt : tick(),
      revisionSeen: state.revision,
    };
    const reduced = reduceRecord(state, record);
    if (reduced.kind === 'refused') {
      throw new Error(`Scripted ${move.action.type} refused: ${reduced.refusal}`);
    }
    records.push(record);
    state = reduced.state;
    seen.push(state);
    options.inspect(state);
  };
  const seatMove = (seat: SeatIndex, action: Action): Move => ({
    actor: { kind: 'seat', seat },
    action,
    outcome: drawActionOutcome(state, action, draw),
    occurredAt: MOMENT,
  });
  commit({
    actor: { kind: 'clock' },
    action: {
      type: 'game-started',
      roster: Array.from({ length: SEATS }, () => ({ kind: 'human' as const })),
    },
    outcome: { firstSeat: 0 },
    occurredAt: MOMENT,
  });
  let actionsThisInterval = new Map<SeatIndex, number>();
  let lastInterval = -1;
  while (state.winner === null && records.length < MOST_RECORDS) {
    const decision = state.pending[0];
    if (decision !== undefined) {
      commit(decide(state, decision, draw));
      continue;
    }
    if (state.setup !== null) {
      const seat = selectSetupSeat(state);
      const legal = listLegalActions(state, seat);
      const action =
        legal
          .filter(
            (candidate): candidate is Extract<Action, { readonly type: 'place-settlement' }> =>
              candidate.type === 'place-settlement',
          )
          .toSorted(
            (left, right) =>
              scoreHarvest(state.board, right.vertex) - scoreHarvest(state.board, left.vertex),
          )[0] ?? legal[0];
      if (action === undefined) throw new Error('No legal setup action');
      commit(seatMove(seat, action));
      continue;
    }
    const interval = state.rush?.interval ?? state.turn?.number ?? 0;
    if (interval !== lastInterval) {
      actionsThisInterval = new Map();
      lastInterval = interval;
    }
    const seats =
      state.rush === null ? [state.turn?.seat ?? 0] : state.seats.map((current) => current.seat);
    const limit = state.rush === null ? ACTIONS_PER_TURN : ACTIONS_PER_SEAT_PER_INTERVAL;
    const turnSeat = state.turn?.seat ?? 0;
    const canRoll =
      state.rush === null && prepareAction(state, turnSeat, { type: 'roll' }).refusal === null;
    if (canRoll) {
      commit(seatMove(turnSeat, { type: 'roll' }));
      continue;
    }
    const builder = seats
      .filter((seat) => (actionsThisInterval.get(seat) ?? 0) < limit)
      .map((seat) => ({ seat, action: selectBuild(state, seat, draw) }))
      .find((candidate) => candidate.action !== undefined);
    if (builder?.action !== undefined) {
      actionsThisInterval.set(builder.seat, (actionsThisInterval.get(builder.seat) ?? 0) + 1);
      commit(seatMove(builder.seat, builder.action));
      continue;
    }
    if (state.rush === null) {
      commit(seatMove(state.turn?.seat ?? 0, { type: 'end-turn' }));
      continue;
    }
    const clock = state.rush.clock;
    const rollAt = clock.kind === 'running' ? clock.nextRollAt : tick();
    second = Math.max(second, (Date.parse(rollAt) - Date.parse(MOMENT)) / 1000);
    commit({
      actor: { kind: 'clock' },
      action: { type: 'rush-rolled', interval: state.rush.interval },
      outcome: drawRoll(state, draw),
      occurredAt: rollAt,
    });
  }
  return { initial, records, final: state, seen };
}
