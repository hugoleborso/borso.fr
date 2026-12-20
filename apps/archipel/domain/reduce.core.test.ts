import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import { describe, expect, it } from 'vitest';
import type { Action, ActionRecord, RandomOutcome } from './action.types';
import { RESOURCES } from './board/board.types';
import { scoreHarvest } from './board/harvest-score.core';
import type { DieFace } from './dice.types';
import type { SeatIndex } from './game-settings.types';
import { DEVELOPMENT_CARDS, type GameState, type SeatController } from './game-state.types';
import { IllegalStateError } from './illegal-state.core';
import { isServerEvent, prepareAction, reduceAll, reduceRecord } from './reduce.core';
import {
  act,
  makeLobby,
  makeMainPhase,
  makeRecord,
  refusalOf,
  withHand,
} from './rules/game-fixture.test-utils';
import { HAND_CARDS, readCount } from './rules/hand.core';
import { listLegalActions } from './rules/legal-actions.core';
import { selectSetupSeat } from './rules/setup.core';
import { countVictoryPoints } from './rules/victory.core';

const ROSTER: SeatController[] = [
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
  { kind: 'human' },
];

const DIE_FACES = 6;
const MOST_RECORDS_IN_A_GAME = 4000;

interface Move {
  readonly seat: SeatIndex;
  readonly action: Action;
  readonly outcome: RandomOutcome | null;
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

function selectByPriority(state: GameState, seat: SeatIndex, legal: readonly Action[]): Action {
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
  const bankTrade = legal.find(
    (action) =>
      action.type === 'trade-with-bank' && readCount(action.receive, scarcest ?? 'ore') > 0,
  );
  const play = legal.find(
    (action) => action.type === 'play-development-card' && action.card.kind !== 'monopoly',
  );
  return (
    byType('place-city') ??
    bestSettlement ??
    (settlements.length === 0 ? byType('place-road') : undefined) ??
    byType('buy-development-card') ??
    play ??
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
  const action = selectByPriority(state, seat, listLegalActions(state, seat));
  if (action.type === 'roll')
    return { seat, action, outcome: { dice: [rollDie(draw), rollDie(draw)] } };
  if (action.type === 'buy-development-card')
    return { seat, action, outcome: drawDevelopmentCard(state, draw) };
  return { seat, action, outcome: null };
}

function playScriptedGame(seed: number): {
  readonly initial: GameState;
  readonly records: ActionRecord[];
  readonly final: GameState;
} {
  const draw = mulberry32(seed);
  const initial = makeLobby({ mapSeed: `scripted-${seed}` });
  const start = makeRecord(
    initial,
    { kind: 'clock' },
    { type: 'game-started', roster: ROSTER },
    { firstSeat: 0 },
  );
  const records: ActionRecord[] = [start];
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

// @FollowsBlueprint test-pure-unit
describe('reduceRecord', () => {
  it('applies a record, sets the revision and refuses with a typed reason', () => {
    const main = withHand(makeMainPhase(0), 0, { wood: 4 });
    const reduced = reduceRecord(
      main,
      makeRecord(main, { kind: 'bot', seat: 0 }, { type: 'end-turn' }),
    );
    expect(reduced.kind === 'applied' && reduced.state.revision).toBe(1);
    expect(
      reduceRecord(main, makeRecord(main, { kind: 'seat', seat: 1 }, { type: 'end-turn' })),
    ).toEqual({
      kind: 'refused',
      refusal: 'not-your-turn',
    });
  });

  it('refuses an action the clock sends, which only writes server events', () => {
    const main = makeMainPhase(0);
    expect(reduceRecord(main, makeRecord(main, { kind: 'clock' }, { type: 'end-turn' }))).toEqual({
      kind: 'refused',
      refusal: 'seat-not-yours',
    });
  });

  it('refuses everything once the game is finished', () => {
    const finished: GameState = { ...makeMainPhase(0), phase: 'finished', winner: 0 };
    expect(refusalOf(finished, 0, { type: 'end-turn' })).toBe('game-finished');
    expect(
      reduceRecord(
        finished,
        makeRecord(finished, { kind: 'clock' }, { type: 'seat-resumed', seat: 0 }),
      ),
    ).toEqual({
      kind: 'refused',
      refusal: 'game-finished',
    });
  });

  it('throws on a record out of order, which only a broken log can hold', () => {
    const main = makeMainPhase(0);
    expect(() =>
      reduceRecord(main, {
        ...makeRecord(main, { kind: 'seat', seat: 0 }, { type: 'end-turn' }),
        revision: 3,
      }),
    ).toThrow(new IllegalStateError('Record 3 cannot follow revision 0'));
  });

  it('crowns the seat whose turn it is as soon as a record takes it to the target', () => {
    const almost: GameState = {
      ...withHand(makeMainPhase(0, { pointTarget: 1 }), 0, { wheat: 2, ore: 3 }),
      buildings: [{ vertex: 30, seat: 1, kind: 'settlement' }],
    };
    const crowned = act(
      {
        ...almost,
        buildings: [{ vertex: 30, seat: 0, kind: 'settlement' }],
        settings: { ...almost.settings, pointTarget: 2 },
      },
      0,
      { type: 'place-city', vertex: 30 },
    );
    expect([crowned.phase, crowned.winner]).toEqual(['finished', 0]);
  });

  it('hands every expansion action to its folder handler', () => {
    const main = makeMainPhase(0);
    const expansionActions: Action[] = [
      { type: 'vote-done' },
      { type: 'place-ship', edge: 1 },
      { type: 'move-ship', from: 1, to: 2 },
      { type: 'choose-gold', resources: { ore: 1 } },
      { type: 'improve-city', track: 'trade' },
    ];
    expect(expansionActions.map((action) => prepareAction(main, 0, action).refusal)).toEqual([
      'wrong-phase',
      'wrong-phase',
      'wrong-phase',
      'wrong-phase',
      'wrong-phase',
    ]);
  });
});

describe('isServerEvent', () => {
  it('tells the events only the server writes from the actions a seat sends', () => {
    expect(isServerEvent({ type: 'offer-expired', offer: 1 })).toBe(true);
    expect(isServerEvent({ type: 'end-turn' })).toBe(false);
  });
});

describe('reduceAll', () => {
  it('throws on a refused record, which a stored log never holds', () => {
    const main = makeMainPhase(0);
    expect(() =>
      reduceAll(main, [makeRecord(main, { kind: 'seat', seat: 2 }, { type: 'roll' })]),
    ).toThrow(new IllegalStateError('Record 1 was refused: wrong-phase'));
  });

  it('replays a whole scripted game from the first placement to a victory', () => {
    const { initial, records, final } = playScriptedGame(20261220);
    expect(final.winner).not.toBeNull();
    expect(final.phase).toBe('finished');
    expect(countVictoryPoints(final, final.winner ?? -1)).toBeGreaterThanOrEqual(10);
    expect(reduceAll(initial, records)).toEqual(final);
    expect(records.length).toBeLessThan(MOST_RECORDS_IN_A_GAME);
  });
});
