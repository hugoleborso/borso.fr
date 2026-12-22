import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import { describe, expect, it } from 'vitest';
import type { Action, ActionRecord, ProgressCardDraw, RandomOutcome } from '../action.types';
import { RESOURCES } from '../board/board.types';
import { scoreHarvest } from '../board/harvest-score.core';
import type { DicePair, DieFace } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, SeatController } from '../game-state.types';
import { reduceAll, reduceRecord } from '../reduce.core';
import { makeLobby, makeMainPhase, makeRecord, refusalOf } from '../rules/game-fixture.test-utils';
import { HAND_CARDS, readCount } from '../rules/hand.core';
import { listLegalActions } from '../rules/legal-actions.core';
import { selectSetupSeat } from '../rules/setup.core';
import { countVictoryPoints } from '../rules/victory.core';
import { buildSeatView } from '../views/seat-view.core';
import { prepareCitiesAction } from './cities-handlers.core';
import { makeCitiesMain } from './cities-fixture.test-utils';
import { EVENT_DIE_SIDES } from './cities-setup.core';
import { type EventDieFace, PROGRESS_CARDS, type ProgressCardKind } from './cities.types';
import { listProgressDrawers, readRedDie } from './progress-draw.core';

const ROSTER: SeatController[] = [{ kind: 'human' }, { kind: 'human' }, { kind: 'human' }];
const DIE_FACES = 6;
const MOST_RECORDS_IN_A_GAME = 6000;
const BARBARIANS_CLOSE = 4;

interface Move {
  readonly seat: SeatIndex;
  readonly action: Action;
  readonly outcome: RandomOutcome | null;
}

function rollDie(draw: RandomDraw): DieFace {
  const face = Math.floor(draw() * DIE_FACES) + 1;
  return face === 1 || face === 2 || face === 3 || face === 4 || face === 5 ? face : 6;
}

function pickFrom<TItem>(items: readonly TItem[], draw: RandomDraw, fallback: TItem): TItem {
  return items[Math.floor(draw() * items.length)] ?? fallback;
}

function drawProgress(
  state: GameState,
  face: EventDieFace,
  dice: DicePair,
  draw: RandomDraw,
): RandomOutcome {
  if (face === 'barbarians') return { dice, eventDie: face };
  const deck = { ...state.cities?.progressDecks[face] };
  const draws: ProgressCardDraw[] = [];
  for (const seat of listProgressDrawers(state, face, readRedDie(dice))) {
    const cards = PROGRESS_CARDS[face].flatMap((card: ProgressCardKind) =>
      Array.from({ length: readCount(deck, card) }, () => card),
    );
    const card = cards[Math.floor(draw() * cards.length)];
    if (card !== undefined) {
      draws.push({ seat, card });
      deck[card] = readCount(deck, card) - 1;
    }
  }
  return { dice, eventDie: face, progressCards: draws };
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
    (action) => action.type === 'play-progress-card' && action.card.kind !== 'blocker-sweep',
  );
  const isBarbarianClose = (state.cities?.barbarianPosition ?? 0) >= BARBARIANS_CLOSE;
  const defence = isBarbarianClose
    ? (byType('activate-defender') ?? byType('build-defender'))
    : undefined;
  return (
    byType('place-city') ??
    byType('improve-city') ??
    bestSettlement ??
    defence ??
    play ??
    byType('build-city-wall') ??
    (settlements.length === 0 ? byType('place-road') : undefined) ??
    bankTrade ??
    byType('end-turn') ??
    byType('roll') ??
    legal[0] ?? { type: 'end-turn' }
  );
}

function drawReward(
  state: GameState,
  seat: SeatIndex,
  action: Action,
  draw: RandomDraw,
): RandomOutcome | null {
  if (action.type !== 'choose-progress-reward') return null;
  const deck = state.cities?.progressDecks[action.track] ?? {};
  const cards = PROGRESS_CARDS[action.track].flatMap((card: ProgressCardKind) =>
    Array.from({ length: readCount(deck, card) }, () => card),
  );
  return { progressCards: [{ seat, card: pickFrom(cards, draw, 'double-wheat') }] };
}

function chooseDecision(state: GameState, draw: RandomDraw): Move | null {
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
    const victim = decision.victims[0] ?? 0;
    const card =
      HAND_CARDS.find((held) => readCount(state.seats[victim]?.hand ?? {}, held) > 0) ?? 'wood';
    return {
      seat: decision.seat,
      action: { type: 'steal', victim },
      outcome: { stolenCards: [{ victim, card }] },
    };
  }
  const legal = listLegalActions(state, decision.seat);
  const action = pickFrom(legal, draw, { type: 'end-turn' });
  return { seat: decision.seat, action, outcome: drawReward(state, decision.seat, action, draw) };
}

function chooseMove(state: GameState, draw: RandomDraw): Move {
  const decided = chooseDecision(state, draw);
  if (decided !== null) return decided;
  const seat = state.setup === null ? (state.turn?.seat ?? 0) : selectSetupSeat(state);
  const action = selectByPriority(state, seat, listLegalActions(state, seat));
  if (action.type !== 'roll') return { seat, action, outcome: null };
  const dice: DicePair = [rollDie(draw), rollDie(draw)];
  const face = pickFrom(EVENT_DIE_SIDES, draw, 'barbarians');
  return { seat, action, outcome: drawProgress(state, face, dice, draw) };
}

function playScriptedCitiesGame(seed: number): {
  readonly initial: GameState;
  readonly records: ActionRecord[];
  readonly final: GameState;
} {
  const draw = mulberry32(seed);
  const initial = makeLobby({
    mapSeed: `cities-${seed}`,
    seatCount: 3,
    expansions: ['cities'],
    pointTarget: 13,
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
    if (reduced.kind === 'refused') {
      throw new Error(`Scripted ${move.action.type} refused: ${reduced.refusal}`);
    }
    records.push(record);
    state = reduced.state;
  }
  return { initial, records, final: state };
}

// @FollowsBlueprint test-pure-unit
describe('prepareCitiesAction', () => {
  it('refuses every cities action in a game that leaves the expansion off', () => {
    expect(
      prepareCitiesAction(makeMainPhase(), 0, { type: 'build-city-wall', vertex: 0 }).refusal,
    ).toBe('wrong-phase');
  });

  it('refuses every progress card answer while the game waits on none', () => {
    const main = makeCitiesMain(0);
    const waiting: GameState = { ...main, phase: 'awaiting-decisions' };
    const neverAsked: Action[] = [
      { type: 'discard-progress-card', card: 'double-ore' },
      { type: 'choose-progress-reward', track: 'trade' },
      { type: 'give-commodity', commodity: 'coin' },
      { type: 'give-cards', cards: { wood: 1 } },
      { type: 'take-cards', cards: { wood: 1 } },
      { type: 'take-progress-card', card: 'double-ore' },
      { type: 'remove-defender', vertex: 0 },
      { type: 'place-deserted-defender', vertex: 0 },
    ];
    expect(neverAsked.map((action) => refusalOf(main, 0, action))).toEqual(
      neverAsked.map(() => 'wrong-phase'),
    );
    expect(neverAsked.map((action) => refusalOf(waiting, 0, action))).toEqual(
      neverAsked.map(() => 'nothing-to-decide'),
    );
  });

  it('refuses an answer whose card the log hid, before it looks at the phase', () => {
    const hidden: Action[] = [
      { type: 'discard-progress-card', card: null },
      { type: 'give-commodity', commodity: null },
      { type: 'take-progress-card', card: null },
    ];
    expect(hidden.map((action) => refusalOf(makeCitiesMain(0), 0, action))).toEqual(
      hidden.map(() => 'invalid-choice'),
    );
  });

  it('plays a whole scripted cities game to a winner and replays it to the same state', () => {
    const { initial, records, final } = playScriptedCitiesGame(20261220);
    expect(final.phase).toBe('finished');
    expect(countVictoryPoints(final, final.winner ?? -1)).toBeGreaterThanOrEqual(13);
    expect(final.cities?.barbarianAttacks).toBeGreaterThan(0);
    expect(reduceAll(initial, records)).toEqual(final);
    const view = buildSeatView(final, { kind: 'seat', seat: 1 });
    expect(view.ownHand?.progressCards).toEqual(final.cities?.seats[1]?.progressCards);
    expect(JSON.stringify(view.cities)).not.toContain('progressCards"');
  });
});
