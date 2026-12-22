import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import { describe, expect, it } from 'vitest';
import type { Action, ActionRecord, Actor, RandomOutcome, ServerEvent } from '../action.types';
import { RESOURCES } from '../board/board.types';
import { scoreHarvest } from '../board/harvest-score.core';
import type { DieFace } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import { DEVELOPMENT_CARDS, type GameState } from '../game-state.types';
import { reduceAll, reduceRecord } from '../reduce.core';
import { HAND_CARDS, readCount } from '../rules/hand.core';
import { listLegalActions } from '../rules/legal-actions.core';
import { refusePlay } from '../rules/play.core';
import { selectSetupSeat } from '../rules/setup.core';
import { countVictoryPoints } from '../rules/victory.core';
import {
  changeSeat,
  listPathEdges,
  makeLobby,
  makeMainPhase,
  MOMENT,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '../rules/game-fixture.test-utils';
import { isRushRunning } from './rush-clock.core';
import { prepareRushAction, prepareRushSeatAction } from './rush-handlers.core';
import {
  actAt,
  makeRecordAt,
  makeRushGame,
  refusalAt,
  RUSH_CLOCK,
  rollAt,
  secondsLater,
} from './rush-fixture.test-utils';

const ROAD_COST = { wood: 1, brick: 1 };
const SETTLEMENT_COST = { wood: 1, brick: 1, wheat: 1, wool: 1 };
const DEVELOPMENT_CARD_COST = { wool: 1, wheat: 1, ore: 1 };
const HOME_OF_SEAT_0 = 30;
const HOME_OF_SEAT_1 = 2;
const CONTESTED_CORNER = 15;
const BRICK_EIGHT = 5;
const WOOD_TEN = 6;
const BRICK_CORNER_OF_SEAT_1 = 3;
const KNIGHT = { type: 'play-development-card', card: { kind: 'knight' } } as const;

function withTwoNetworksToTheContestedCorner(state: GameState): GameState {
  const seat0 = withRoads(
    withBuilding(state, 0, HOME_OF_SEAT_0),
    0,
    listPathEdges(state, [HOME_OF_SEAT_0, 25, CONTESTED_CORNER]),
  );
  return withRoads(
    withBuilding(seat0, 1, HOME_OF_SEAT_1),
    1,
    listPathEdges(state, [HOME_OF_SEAT_1, 14, CONTESTED_CORNER]),
  );
}

// @FollowsBlueprint test-pure-unit
describe('prepareRushAction', () => {
  it('refuses a vote outside a rush', () => {
    expect(prepareRushAction(makeMainPhase(), 0).refusal).toBe('wrong-phase');
  });
});

describe('building in a rush', () => {
  it('lets every seat build between two rolls, with no turn to wait for', () => {
    const ready = withHand(
      withHand(withTwoNetworksToTheContestedCorner(makeRushGame()), 0, ROAD_COST),
      1,
      ROAD_COST,
    );
    const first = actAt(ready, 1, {
      type: 'place-road',
      edge: listPathEdges(ready, [2, 1])[0] ?? -1,
    });
    const second = actAt(first, 0, {
      type: 'place-road',
      edge: listPathEdges(ready, [HOME_OF_SEAT_0, 29])[0] ?? -1,
    });
    expect([second.phase, second.turn, second.roads.length, second.seats[0]?.hand]).toEqual([
      'rush-live',
      null,
      6,
      {},
    ]);
  });

  it('gives a contested corner to the first record and refuses the second, cards kept', () => {
    const ready = withHand(
      withHand(withTwoNetworksToTheContestedCorner(makeRushGame()), 0, SETTLEMENT_COST),
      1,
      SETTLEMENT_COST,
    );
    const won = actAt(ready, 0, { type: 'place-settlement', vertex: CONTESTED_CORNER });
    expect(refusalAt(won, 1, { type: 'place-settlement', vertex: CONTESTED_CORNER })).toBe(
      'spot-taken',
    );
    expect(won.seats[1]?.hand).toEqual(SETTLEMENT_COST);
  });

  it('refuses ending a turn, rolling and passing a build window, which rush has not', () => {
    const live = makeRushGame();
    expect([
      refusalAt(live, 0, { type: 'end-turn' }),
      refusalAt(live, 0, { type: 'roll' }),
      refusalAt(live, 0, { type: 'pass-build-window' }),
    ]).toEqual(['wrong-phase', 'wrong-phase', 'wrong-phase']);
  });

  it('crowns the seat whose build takes it to the target at once', () => {
    const ready = withHand(
      withBuilding(withTwoNetworksToTheContestedCorner(makeRushGame({ pointTarget: 3 })), 1, 40),
      1,
      SETTLEMENT_COST,
    );
    const crowned = actAt(ready, 1, { type: 'place-settlement', vertex: CONTESTED_CORNER });
    expect([crowned.phase, crowned.winner, crowned.deadlines]).toEqual(['finished', 1, []]);
    expect(refusalAt(crowned, 0, { type: 'vote-done' })).toBe('game-finished');
  });
});

describe('trading in a rush', () => {
  const OFFER = {
    type: 'offer-trade',
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [2],
  } as const;

  it('lets any two seats trade between two rolls', () => {
    const ready = withHand(withHand(makeRushGame(), 1, { wood: 1 }), 2, { ore: 1 });
    const offered = actAt(ready, 1, OFFER);
    const accepted = actAt(offered, 2, {
      type: 'answer-trade',
      offer: 1,
      answer: { kind: 'accept' },
    });
    const traded = actAt(accepted, 1, { type: 'confirm-trade', offer: 1, partner: 2 });
    expect([traded.seats[1]?.hand, traded.seats[2]?.hand, traded.trades]).toEqual([
      { ore: 1 },
      { wood: 1 },
      [],
    ]);
  });

  it('refuses a counter-offer, which rush has not', () => {
    const offered = actAt(withHand(makeRushGame(), 1, { wood: 1 }), 1, OFFER);
    expect(
      refusalAt(withHand(offered, 2, { wheat: 1 }), 2, {
        type: 'answer-trade',
        offer: 1,
        answer: { kind: 'counter', give: { wheat: 1 }, receive: { wood: 1 } },
      }),
    ).toBe('invalid-trade');
  });

  it('closes every live offer at the next roll', () => {
    const offered = actAt(withHand(makeRushGame(), 1, { wood: 1 }), 1, OFFER);
    expect(offered.trades).toHaveLength(1);
    expect(rollAt(offered, [2, 3], secondsLater(30)).trades).toEqual([]);
  });
});

describe('development cards in a rush', () => {
  it('waits for the next roll to play a card bought in this interval', () => {
    const bought = actAt(
      withHand(makeRushGame(), 3, DEVELOPMENT_CARD_COST),
      3,
      { type: 'buy-development-card' },
      secondsLater(1),
      { developmentCard: 'knight' },
    );
    expect(refusalAt(bought, 3, KNIGHT)).toBe('card-not-playable');
    expect(refusalAt(rollAt(bought, [2, 3], secondsLater(30)), 3, KNIGHT)).toBeNull();
  });

  it('plays one card per seat between two rolls, and each seat has its own', () => {
    const holding = withDevelopmentCards(
      withDevelopmentCards(makeRushGame(), 3, { 'road-building': 2 }),
      2,
      { 'road-building': 1 },
    );
    const card = { type: 'play-development-card', card: { kind: 'road-building' } } as const;
    const played = actAt(holding, 3, card);
    expect(refusalAt(played, 3, card)).toBe('card-not-playable');
    expect(refusalAt(played, 2, card)).toBeNull();
    expect(refusalAt(rollAt(played, [2, 3], secondsLater(30)), 3, card)).toBeNull();
  });

  it('leaves the clock running for a knight, whose seat moves the blocker before its next action', () => {
    const holding = withHand(withDevelopmentCards(makeRushGame(), 3, { knight: 1 }), 0, {
      wood: 4,
    });
    const clock = holding.rush?.clock;
    const knighted = actAt(holding, 3, KNIGHT, secondsLater(10));
    expect([knighted.phase, knighted.rush?.clock, knighted.pending, knighted.turn]).toEqual([
      'rush-live',
      clock,
      [{ kind: 'move-blocker', seat: 3, blockers: ['blocker'] }],
      null,
    ]);
    const trade = { type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } } as const;
    expect(actAt(knighted, 0, trade).seats[0]?.hand).toEqual({ ore: 1 });
    expect([
      refusalAt(withHand(knighted, 3, DEVELOPMENT_CARD_COST), 3, { type: 'buy-development-card' }),
      refusalAt(knighted, 3, { type: 'vote-done' }),
      refusalAt(knighted, 0, { type: 'vote-done' }),
      refusalAt(knighted, 0, { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN }),
    ]).toEqual(['wrong-phase', 'wrong-phase', null, 'wrong-phase']);
    const moved = actAt(
      knighted,
      3,
      { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN },
      secondsLater(15),
    );
    expect([
      moved.phase,
      moved.blocker,
      moved.pending,
      moved.rush?.clock,
      moved.rush?.nextBlockerMover,
    ]).toEqual(['rush-live', WOOD_TEN, [], clock, 0]);
  });

  it('settles a decision left without an answer after the delay of an absent seat, counted once', () => {
    const holding = withDevelopmentCards(makeRushGame(), 3, { knight: 1 });
    const roll = { kind: 'rush-roll', at: secondsLater(RUSH_CLOCK) } as const;
    const knighted = actAt(holding, 3, KNIGHT, secondsLater(10));
    const delay = { kind: 'turn-timer', seat: 3, at: secondsLater(40) } as const;
    expect(knighted.deadlines).toEqual([roll, delay]);
    const voted = actAt(knighted, 0, { type: 'vote-done' }, secondsLater(12));
    expect(voted.deadlines).toEqual([roll, delay]);
    const offered = actAt(
      withHand(knighted, 0, { wood: 1 }),
      0,
      { type: 'offer-trade', give: { wood: 1 }, receive: { ore: 1 }, recipients: [1] },
      secondsLater(14),
    );
    expect(offered.deadlines).toEqual([roll, delay]);
    const rolled = rollAt(knighted, [2, 3], secondsLater(RUSH_CLOCK));
    expect(rolled.deadlines).toEqual([
      delay,
      { kind: 'rush-roll', at: secondsLater(2 * RUSH_CLOCK) },
    ]);
    const moved = actAt(
      rolled,
      3,
      { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN },
      secondsLater(35),
    );
    expect(moved.deadlines).toEqual([{ kind: 'rush-roll', at: secondsLater(2 * RUSH_CLOCK) }]);
  });

  it('gives each step of one decision a whole delay', () => {
    const holding = withHand(
      withBuilding(
        withDevelopmentCards(makeRushGame(), 3, { knight: 1 }),
        1,
        BRICK_CORNER_OF_SEAT_1,
      ),
      1,
      { wood: 1 },
    );
    const moved = actAt(
      actAt(holding, 3, KNIGHT, secondsLater(10)),
      3,
      { type: 'move-blocker', blocker: 'blocker', tile: BRICK_EIGHT },
      secondsLater(20),
    );
    expect([moved.pending, moved.deadlines.at(-1)]).toEqual([
      [{ kind: 'steal', seat: 3, victims: [1] }],
      { kind: 'turn-timer', seat: 3, at: secondsLater(50) },
    ]);
  });

  it('crowns a knight that brings the largest army, with no blocker move left to wait for', () => {
    const veteran = changeSeat(
      withDevelopmentCards(makeRushGame({ pointTarget: 2 }), 3, { knight: 1 }),
      3,
      { playedKnights: 2 },
    );
    const crowned = actAt(veteran, 3, KNIGHT, secondsLater(10));
    expect([crowned.phase, crowned.winner, crowned.pending, crowned.awards.largestArmy]).toEqual([
      'finished',
      3,
      [],
      3,
    ]);
  });

  it('leaves the hands as they are while no seat owes a card', () => {
    const game = withHand(makeRushGame(), 0, { wood: 4 });
    if (!isRushRunning(game)) throw new RangeError('The fixture runs a rush');
    const shown: GameState[] = [];
    prepareRushSeatAction(game, 0, { type: 'buy-development-card' }, (state) => {
      shown.push(state);
      return refusePlay('wrong-phase');
    });
    expect(shown).toHaveLength(1);
    expect(shown[0]?.seats).toBe(game.seats);
  });

  it('lets two knights wait on their own seats, each answering its own', () => {
    const holding = withDevelopmentCards(
      withDevelopmentCards(makeRushGame(), 3, { knight: 1 }),
      1,
      { knight: 1 },
    );
    const both = actAt(actAt(holding, 3, KNIGHT), 1, KNIGHT);
    expect(both.pending.map((decision) => decision.seat)).toEqual([3, 1]);
    const first = actAt(both, 1, { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN });
    expect([first.phase, first.pending.map((decision) => decision.seat)]).toEqual([
      'rush-live',
      [3],
    ]);
    const second = actAt(first, 3, { type: 'move-blocker', blocker: 'blocker', tile: BRICK_EIGHT });
    expect([second.phase, second.blocker, second.pending]).toEqual(['rush-live', BRICK_EIGHT, []]);
  });
});

describe('a seven in a rush', () => {
  it('waits for the discards, then the blocker and the steal, then restarts the clock', () => {
    const crowded = withHand(
      withHand(withBuilding(makeRushGame(), 1, BRICK_CORNER_OF_SEAT_1), 1, { wood: 8 }),
      2,
      { ore: 9 },
    );
    const seven = rollAt(crowded, [5, 2], secondsLater(30));
    const firstDiscard = actAt(seven, 2, { type: 'discard', cards: { ore: 4 } }, secondsLater(31));
    expect([firstDiscard.phase, firstDiscard.pending]).toEqual([
      'rush-paused',
      [{ kind: 'discard', seat: 1, count: 4, cause: 'seven' }],
    ]);
    expect(refusalAt(withHand(firstDiscard, 0, ROAD_COST), 0, KNIGHT)).toBe('wrong-phase');
    const discarded = actAt(
      firstDiscard,
      1,
      { type: 'discard', cards: { wood: 4 } },
      secondsLater(32),
    );
    expect(discarded.pending).toEqual([{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }]);
    const moved = actAt(
      discarded,
      0,
      { type: 'move-blocker', blocker: 'blocker', tile: BRICK_EIGHT },
      secondsLater(33),
    );
    expect([moved.phase, moved.pending]).toEqual([
      'rush-paused',
      [{ kind: 'steal', seat: 0, victims: [1] }],
    ]);
    const robbed = actAt(moved, 0, { type: 'steal', victim: 1 }, secondsLater(34), {
      stolenCards: [{ victim: 1, card: 'wood' }],
    });
    expect([
      robbed.phase,
      robbed.seats[0]?.hand,
      robbed.rush?.clock,
      robbed.deadlines,
      robbed.rush?.nextBlockerMover,
    ]).toEqual([
      'rush-live',
      { wood: 1 },
      { kind: 'running', nextRollAt: secondsLater(64) },
      [{ kind: 'rush-roll', at: secondsLater(64) }],
      1,
    ]);
  });

  it('pauses while a knight waits, sets its move aside and gives it back once the seven is settled', () => {
    const holding = withDevelopmentCards(makeRushGame(), 3, { knight: 1 });
    const waiting = { kind: 'move-blocker', seat: 3, blockers: ['blocker'] } as const;
    const seven = rollAt(actAt(holding, 3, KNIGHT, secondsLater(10)), [3, 4], secondsLater(30));
    expect([seven.phase, seven.rush?.clock, seven.pending, seven.deadlines]).toEqual([
      'rush-paused',
      { kind: 'paused', setAside: [waiting] },
      [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
      [{ kind: 'turn-timer', seat: 0, at: secondsLater(60) }],
    ]);
    expect(refusalAt(seven, 1, { type: 'vote-done' })).toBe('wrong-phase');
    const move = { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN } as const;
    expect(refusalAt(seven, 3, move)).toBe('nothing-to-decide');
    const settled = actAt(seven, 0, move, secondsLater(35));
    expect([settled.phase, settled.pending, settled.deadlines]).toEqual([
      'rush-live',
      [waiting],
      [
        { kind: 'rush-roll', at: secondsLater(65) },
        { kind: 'turn-timer', seat: 3, at: secondsLater(65) },
      ],
    ]);
  });

  it('gives each seat a seven awaits its own delay, whole again at each step and never pushed back by another', () => {
    const crowded = withHand(
      withHand(withBuilding(makeRushGame(), 1, BRICK_CORNER_OF_SEAT_1), 1, { wood: 8 }),
      0,
      { ore: 8 },
    );
    const seven = rollAt(crowded, [5, 2], secondsLater(30));
    expect(seven.deadlines).toEqual([
      { kind: 'turn-timer', seat: 0, at: secondsLater(60) },
      { kind: 'turn-timer', seat: 1, at: secondsLater(60) },
    ]);
    const first = actAt(seven, 0, { type: 'discard', cards: { ore: 4 } }, secondsLater(40));
    expect(first.deadlines).toEqual([{ kind: 'turn-timer', seat: 1, at: secondsLater(60) }]);
    const second = actAt(first, 1, { type: 'discard', cards: { wood: 4 } }, secondsLater(45));
    expect(second.deadlines).toEqual([{ kind: 'turn-timer', seat: 0, at: secondsLater(75) }]);
    const moved = actAt(
      second,
      0,
      { type: 'move-blocker', blocker: 'blocker', tile: BRICK_EIGHT },
      secondsLater(50),
    );
    expect([moved.phase, moved.deadlines]).toEqual([
      'rush-paused',
      [{ kind: 'turn-timer', seat: 0, at: secondsLater(80) }],
    ]);
  });

  it('gives a decision set aside a whole delay again, even to the seat that settled the seven', () => {
    const holding = withDevelopmentCards(makeRushGame(), 0, { knight: 1 });
    const seven = rollAt(actAt(holding, 0, KNIGHT, secondsLater(10)), [3, 4], secondsLater(30));
    expect(seven.deadlines).toEqual([{ kind: 'turn-timer', seat: 0, at: secondsLater(60) }]);
    const settled = actAt(
      seven,
      0,
      { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN },
      secondsLater(35),
    );
    expect(settled.deadlines).toEqual([
      { kind: 'rush-roll', at: secondsLater(65) },
      { kind: 'turn-timer', seat: 0, at: secondsLater(65) },
    ]);
  });

  it('gives the right to move the blocker to the next seat after each seven, round the table', () => {
    const live = makeRushGame();
    const last = { ...live, rush: { ...live.rush, nextBlockerMover: 3 } };
    const seven = rollAt(last, [1, 6], secondsLater(30));
    const resumed = actAt(
      seven,
      3,
      { type: 'move-blocker', blocker: 'blocker', tile: WOOD_TEN },
      secondsLater(31),
    );
    expect(resumed.rush?.nextBlockerMover).toBe(0);
  });
});

const SCRIPTED_SEATS = 3;
const MOST_RECORDS_IN_A_RUSH = 3000;
const ACTIONS_PER_SEAT_PER_INTERVAL = 3;
const DIE_FACES = 6;

interface ScriptedRush {
  readonly initial: GameState;
  readonly records: ActionRecord[];
  readonly final: GameState;
}

function rollDie(draw: RandomDraw): DieFace {
  const face = Math.floor(draw() * DIE_FACES) + 1;
  return face === 1 || face === 2 || face === 3 || face === 4 || face === 5 ? face : 6;
}

function drawDevelopmentCard(state: GameState, draw: RandomDraw): RandomOutcome {
  const deck = DEVELOPMENT_CARDS.flatMap((card) =>
    Array.from({ length: readCount(state.decks.developmentCards, card) }, () => card),
  );
  return { developmentCard: deck[Math.floor(draw() * deck.length)] ?? 'knight' };
}

function selectBuild(state: GameState, seat: SeatIndex): Action | undefined {
  const legal = listLegalActions(state, seat);
  const byType = (type: Action['type']): Action | undefined =>
    legal.find((action) => action.type === type);
  const settlements = legal.filter(
    (action): action is Extract<Action, { readonly type: 'place-settlement' }> =>
      action.type === 'place-settlement',
  );
  const bestSettlement = settlements.toSorted(
    (left, right) =>
      scoreHarvest(state.board, right.vertex) - scoreHarvest(state.board, left.vertex),
  )[0];
  const hand = state.seats[seat]?.hand ?? {};
  const scarcest = RESOURCES.toSorted(
    (left, right) => readCount(hand, left) - readCount(hand, right),
  )[0];
  return (
    byType('place-city') ??
    bestSettlement ??
    (settlements.length === 0 ? byType('place-road') : undefined) ??
    byType('buy-development-card') ??
    legal.find(
      (action) => action.type === 'play-development-card' && action.card.kind !== 'monopoly',
    ) ??
    legal.find(
      (action) =>
        action.type === 'trade-with-bank' && readCount(action.receive, scarcest ?? 'ore') > 0,
    )
  );
}

function decideFor(
  state: GameState,
  draw: RandomDraw,
): { seat: SeatIndex; action: Action; outcome: RandomOutcome | null } | null {
  const decision = state.pending[0];
  if (decision === undefined) return null;
  if (decision.kind === 'discard') {
    const hand = state.seats[decision.seat]?.hand ?? {};
    const cards = HAND_CARDS.reduce<Record<string, number>>((chosen, card) => {
      const left = decision.count - Object.values(chosen).reduce((sum, count) => sum + count, 0);
      return { ...chosen, [card]: Math.min(left, readCount(hand, card)) };
    }, {});
    return { seat: decision.seat, action: { type: 'discard', cards }, outcome: null };
  }
  if (decision.kind === 'steal') {
    const victim = decision.victims[Math.floor(draw() * decision.victims.length)] ?? 0;
    const card =
      HAND_CARDS.find((held) => readCount(state.seats[victim]?.hand ?? {}, held) > 0) ?? 'wood';
    return {
      seat: decision.seat,
      action: { type: 'steal', victim },
      outcome: { stolenCards: [{ victim, card }] },
    };
  }
  const [move] = listLegalActions(state, decision.seat);
  return { seat: decision.seat, action: move ?? { type: 'end-turn' }, outcome: null };
}

function playScriptedRush(seed: number): ScriptedRush {
  const draw = mulberry32(seed);
  const initial = makeLobby({ mode: 'rush', seatCount: SCRIPTED_SEATS, mapSeed: `rush-${seed}` });
  const records: ActionRecord[] = [];
  let state = initial;
  let second = 0;
  const commit = (
    actor: Actor,
    action: Action | ServerEvent,
    outcome: RandomOutcome | null,
    occurredAt: string,
  ): void => {
    const record = makeRecordAt(state, actor, action, occurredAt, outcome);
    const reduced = reduceRecord(state, record);
    if (reduced.kind === 'refused')
      throw new Error(`Scripted ${action.type} refused: ${reduced.refusal}`);
    records.push(record);
    state = reduced.state;
  };
  const tick = (): string => {
    second += 1;
    return secondsLater(second);
  };
  commit(
    { kind: 'clock' },
    { type: 'game-started', roster: [{ kind: 'human' }, { kind: 'human' }, { kind: 'human' }] },
    { firstSeat: 0 },
    tick(),
  );
  while (state.phase === 'setup') {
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
    commit({ kind: 'seat', seat }, action, null, tick());
  }
  let actionsThisInterval = new Map<SeatIndex, number>();
  while (state.winner === null && records.length < MOST_RECORDS_IN_A_RUSH) {
    const decided = decideFor(state, draw);
    if (decided !== null) {
      commit({ kind: 'seat', seat: decided.seat }, decided.action, decided.outcome, tick());
      continue;
    }
    const builder = state.seats
      .map((current) => current.seat)
      .find(
        (seat) =>
          (actionsThisInterval.get(seat) ?? 0) < ACTIONS_PER_SEAT_PER_INTERVAL &&
          selectBuild(state, seat) !== undefined,
      );
    if (builder !== undefined) {
      const action = selectBuild(state, builder) ?? { type: 'end-turn' };
      const outcome =
        action.type === 'buy-development-card' ? drawDevelopmentCard(state, draw) : null;
      actionsThisInterval.set(builder, (actionsThisInterval.get(builder) ?? 0) + 1);
      commit({ kind: 'seat', seat: builder }, action, outcome, tick());
      continue;
    }
    const interval = state.rush?.interval ?? 0;
    if (interval % 2 === 0) {
      state.seats.forEach((current) => {
        commit({ kind: 'seat', seat: current.seat }, { type: 'vote-done' }, null, tick());
      });
    }
    const clock = state.rush?.clock;
    const rollAtClock = clock?.kind === 'running' ? clock.nextRollAt : tick();
    second = Math.max(second, (Date.parse(rollAtClock) - Date.parse(MOMENT)) / 1000);
    commit(
      { kind: 'clock' },
      { type: 'rush-rolled', interval },
      { dice: [rollDie(draw), rollDie(draw)] },
      rollAtClock,
    );
    actionsThisInterval = new Map();
  }
  return { initial, records, final: state };
}

describe('a whole rush game', () => {
  it('plays from the lobby to a winner and replays to the same final state', () => {
    const { initial, records, final } = playScriptedRush(7);
    const types = new Set<string>(records.map((record) => record.action.type));
    expect(final.phase).toBe('finished');
    expect(final.winner).not.toBeNull();
    expect(countVictoryPoints(final, final.winner ?? -1)).toBeGreaterThanOrEqual(10);
    expect(
      ['vote-done', 'rush-rolled', 'discard', 'move-blocker'].every((type) => types.has(type)),
    ).toBe(true);
    expect(reduceAll(initial, records)).toEqual(final);
  });
});
