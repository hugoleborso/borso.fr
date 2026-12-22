import { describe, expect, it } from 'vitest';
import type { Action } from '../action.types';
import type { TileFace } from '../board/board.types';
import type { DicePair } from '../dice.types';
import type { GameState } from '../game-state.types';
import { act, refusalOf, withBuilding, withHand } from '../rules/game-fixture.test-utils';
import { listLegalActions } from '../rules/legal-actions.core';
import {
  makeCitiesMain,
  makeCitiesRollPhase,
  makeDefender,
  withCitiesSeat,
  withDefenders,
  withImprovement,
} from './cities-fixture.test-utils';
import type { ProgressCardCounts, ProgressCardPlay } from './cities.types';
import { readImprovement } from './improvement.core';

const WOOD_TEN = 6;
const ORE_FOUR = 10;
const WOOD_NINE = 11;
const BRICK_EIGHT = 5;
const WOOL_TWELVE = 19;

function hold(state: GameState, cards: ProgressCardCounts): GameState {
  return withCitiesSeat(state, 0, { progressCards: cards });
}

function play(card: ProgressCardPlay): Action {
  return { type: 'play-progress-card', card };
}

function readToken(state: GameState, tile: number): number | null {
  const face: TileFace | undefined = state.board.tiles[tile]?.face;
  return face?.kind === 'revealed' ? face.numberToken : null;
}

function chooseDice(dice: DicePair): Action {
  return play({ kind: 'choose-dice', dice });
}

// @FollowsBlueprint test-pure-unit
describe('the science progress cards', () => {
  it('fixes the dice of the coming roll before the roll, and refuses a second pair', () => {
    const rolling = hold(makeCitiesRollPhase(0), { 'choose-dice': 2 });
    const chosen = act(rolling, 0, play({ kind: 'choose-dice', dice: [5, 3] }));
    expect([chosen.cities?.chosenDice, chosen.phase]).toEqual([[5, 3], 'roll']);
    expect(chosen.cities?.seats[0]?.progressCards).toEqual({ 'choose-dice': 1 });
    expect(refusalOf(chosen, 0, play({ kind: 'choose-dice', dice: [1, 1] }))).toBe(
      'invalid-choice',
    );
    const rolled = act(chosen, 0, { type: 'roll' }, { eventDie: 'barbarians' });
    expect([rolled.diceHistory.at(-1)?.dice, rolled.cities?.chosenDice]).toEqual([[5, 3], null]);
    const main = hold(makeCitiesMain(0), { 'choose-dice': 1 });
    expect(refusalOf(main, 0, play({ kind: 'choose-dice', dice: [1, 1] }))).toBe('wrong-phase');
  });

  it('refuses with balanced dice a pair the deck no longer holds, so the coming roll always applies', () => {
    const rolling = hold(makeCitiesRollPhase(0), { 'choose-dice': 1 });
    const balanced: GameState = {
      ...rolling,
      decks: {
        ...rolling.decks,
        balancedDice: [
          [3, 5],
          [5, 1],
          [2, 2],
        ],
      },
    };
    expect([
      refusalOf(balanced, 0, chooseDice([5, 3])),
      refusalOf(balanced, 0, chooseDice([5, 2])),
    ]).toEqual(['invalid-choice', 'invalid-choice']);
    expect(
      listLegalActions(balanced, 0).flatMap((action) =>
        action.type === 'play-progress-card' && action.card.kind === 'choose-dice'
          ? [action.card.dice]
          : [],
      ),
    ).toEqual([
      [2, 2],
      [3, 5],
      [5, 1],
    ]);
    const rolled = act(
      act(balanced, 0, chooseDice([2, 2])),
      0,
      { type: 'roll' },
      { eventDie: 'barbarians' },
    );
    expect([rolled.diceHistory.at(-1)?.dice, rolled.decks.balancedDice]).toEqual([
      [2, 2],
      [
        [3, 5],
        [5, 1],
      ],
    ]);
  });

  it('refuses to swap two tiles that show the same number', () => {
    const holder = hold(makeCitiesMain(0), { 'swap-number-tokens': 1 });
    const twin = holder.board.tiles.find(
      (tile) => tile.id !== WOOD_TEN && readToken(holder, tile.id) === 10,
    );
    expect(
      refusalOf(
        holder,
        0,
        play({ kind: 'swap-number-tokens', tiles: [WOOD_TEN, twin?.id ?? WOOD_TEN] }),
      ),
    ).toBe('invalid-choice');
    expect(twin).toBeDefined();
  });

  it('swaps two number tokens that are neither a red number nor a two or a twelve', () => {
    const holder = hold(makeCitiesMain(0), { 'swap-number-tokens': 1 });
    const swapped = act(
      holder,
      0,
      play({ kind: 'swap-number-tokens', tiles: [WOOD_TEN, ORE_FOUR] }),
    );
    expect([readToken(swapped, WOOD_TEN), readToken(swapped, ORE_FOUR)]).toEqual([4, 10]);
    expect(readToken(swapped, WOOD_NINE)).toBe(9);
    const swap = (tiles: readonly [number, number]) =>
      refusalOf(holder, 0, play({ kind: 'swap-number-tokens', tiles }));
    expect([
      swap([WOOD_TEN, WOOD_TEN]),
      swap([WOOD_TEN, BRICK_EIGHT]),
      swap([WOOL_TWELVE, WOOD_TEN]),
      swap([WOOD_TEN, 0]),
      swap([WOOD_TEN, 999]),
    ]).toEqual([
      'invalid-choice',
      'spot-not-legal',
      'spot-not-legal',
      'spot-not-legal',
      'spot-not-legal',
    ]);
  });

  it('leaves a hidden tile hidden when it swaps two tokens beside it', () => {
    const holder = hold(makeCitiesMain(0), { 'swap-number-tokens': 1 });
    const hidden: GameState = {
      ...holder,
      board: {
        ...holder.board,
        tiles: holder.board.tiles.map((tile) =>
          tile.id === 0 ? { ...tile, face: { kind: 'hidden' } } : tile,
        ),
      },
    };
    const swapped = act(
      hidden,
      0,
      play({ kind: 'swap-number-tokens', tiles: [WOOD_TEN, ORE_FOUR] }),
    );
    expect(swapped.board.tiles[0]?.face).toEqual({ kind: 'hidden' });
  });

  it('improves a track for one commodity less than its level costs', () => {
    const scholar = withImprovement(
      withHand(
        withBuilding(hold(makeCitiesMain(0), { 'cheaper-improvement': 2 }), 0, 1, 'city'),
        0,
        {
          paper: 2,
        },
      ),
      0,
      'science',
      2,
    );
    const improved = act(scholar, 0, play({ kind: 'cheaper-improvement', track: 'science' }));
    expect([readImprovement(improved, 0, 'science'), improved.seats[0]?.hand]).toEqual([3, {}]);
    const first = act(
      withHand(scholar, 0, {}),
      0,
      play({ kind: 'cheaper-improvement', track: 'trade' }),
    );
    expect(readImprovement(first, 0, 'trade')).toBe(1);
    expect(
      refusalOf(
        withHand(scholar, 0, { paper: 1 }),
        0,
        play({ kind: 'cheaper-improvement', track: 'science' }),
      ),
    ).toBe('insufficient-resources');
  });

  it('turns an own settlement into a city for one wheat and two ore', () => {
    const builder = withHand(
      withBuilding(hold(makeCitiesMain(0), { 'cheaper-city': 1 }), 0, 1),
      0,
      { wheat: 1, ore: 2 },
    );
    const raised = act(builder, 0, play({ kind: 'cheaper-city', vertex: 1 }));
    expect(raised.buildings).toEqual([{ vertex: 1, seat: 0, kind: 'city' }]);
    expect([raised.seats[0]?.hand, raised.seats[0]?.supply.cities]).toEqual([{}, 3]);
    expect(
      refusalOf(
        withHand(builder, 0, { wheat: 1, ore: 1 }),
        0,
        play({ kind: 'cheaper-city', vertex: 1 }),
      ),
    ).toBe('insufficient-resources');
    expect(refusalOf(builder, 0, play({ kind: 'cheaper-city', vertex: 2 }))).toBe('spot-not-legal');
  });

  it('promotes up to two own defenders for free, under the rules of a bought promotion', () => {
    const knights = withDefenders(hold(makeCitiesMain(0), { 'free-promotions': 1 }), [
      makeDefender(0, 1),
      makeDefender(0, 2, { level: 'mighty' }),
      makeDefender(0, 3),
      makeDefender(1, 30),
    ]);
    const promoted = act(knights, 0, play({ kind: 'free-promotions', defenders: [1, 3] }));
    expect(promoted.cities?.defenders.map((defender) => defender.level)).toEqual([
      'strong',
      'mighty',
      'strong',
      'basic',
    ]);
    const promote = (defenders: readonly number[]) =>
      refusalOf(knights, 0, play({ kind: 'free-promotions', defenders }));
    expect([promote([]), promote([1, 3, 1]), promote([1, 1]), promote([2]), promote([30])]).toEqual(
      [
        'invalid-choice',
        'invalid-choice',
        'invalid-choice',
        'defender-level-maxed',
        'not-your-piece',
      ],
    );
    expect(promote([2, 30])).toBe('defender-level-maxed');
    const three = withDefenders(knights, [makeDefender(0, 4)]);
    expect(refusalOf(three, 0, play({ kind: 'free-promotions', defenders: [1, 3, 4] }))).toBe(
      'invalid-choice',
    );
    const strongFull = withDefenders(knights, [makeDefender(0, 4, { level: 'strong' })]);
    expect(refusalOf(strongFull, 0, play({ kind: 'free-promotions', defenders: [1, 3] }))).toBe(
      'no-pieces-left',
    );
  });
});
