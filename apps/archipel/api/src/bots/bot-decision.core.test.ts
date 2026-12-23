import { describe, expect, it } from 'vitest';
import type { Action } from '@domain/action.types';
import type { GameState } from '@domain/game-state.types';
import { HAND_CARDS, countCards, readCount } from '@domain/rules/hand.core';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeSeaMain, withShips } from '@domain/sea/sea-fixture.test-utils';
import { projectAction } from './bot-position.core';
import { drawFrom, viewOf } from './bot-game.test-utils';
import {
  chooseOptionByValue,
  discardAtRandom,
  discardByValue,
  pickAtRandom,
  scoreOption,
} from './bot-decision.core';
import {
  makeCitiesMain,
  makeDefender,
  withDefenders,
} from '@domain/cities/cities-fixture.test-utils';

const WHEAT_SIX = 23;
const WHEAT_SIX_SOUTH = 25;
const ORE_FIVE = 26;
const BRICK_NINE = 17;
const WOOD_THREE = 20;

// @FollowsBlueprint test-pure-unit
describe('pickAtRandom', () => {
  it('picks the item the draw points at, and nothing from an empty list', () => {
    expect(pickAtRandom(['a', 'b', 'c'], () => 0.5)).toBe('b');
    expect(pickAtRandom(['a', 'b', 'c'], () => 0.99)).toBe('c');
    expect(pickAtRandom<string>([], () => 0)).toBeUndefined();
  });
});

describe('discardAtRandom', () => {
  it('discards exactly the count, from the cards its seat holds', () => {
    const hand = { wood: 3, ore: 2, paper: 3 };
    const view = viewOf(withHand(makeMainPhase(0), 0, hand), 0);
    const discarded = discardAtRandom(view, 4, drawFrom([0.3, 0.8, 0.1, 0.6, 0.2]));
    expect(countCards(discarded)).toBe(4);
    expect(HAND_CARDS.every((card) => readCount(discarded, card) <= readCount(hand, card))).toBe(
      true,
    );
    expect(discardAtRandom(view, 4, () => 0)).not.toEqual(discardAtRandom(view, 4, () => 0.99));
  });
});

describe('discardByValue', () => {
  it('keeps the cards of the city it is about to build', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, {
      wheat: 2,
      ore: 3,
      wool: 3,
      brick: 2,
    });
    const discarded = discardByValue(viewOf(ready, 0), 5, 'builder', projectAction);
    expect(discarded).toEqual({ wool: 3, brick: 2 });
  });

  it('breaks a tie between equal cards by the card order', () => {
    const even = withHand(makeMainPhase(0), 0, { wood: 1, brick: 1 });
    expect(discardByValue(viewOf(even, 0), 1, 'merchant', projectAction)).toEqual({ wood: 1 });
  });
});

function optionsOf(state: GameState, seat: number, type: Action['type']): Action[] {
  return viewOf(state, seat).legalActions.filter((action) => action.type === type);
}

function awaiting(state: GameState, decision: GameState['pending'][number]): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: [decision] };
}

describe('chooseOptionByValue', () => {
  it('moves the blocker onto the leader best tile and off its own', () => {
    const table = withBuilding(
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 0, 41), 1, 30), 2, 43),
      2,
      33,
    );
    const state = awaiting(table, {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    const chosen = chooseOptionByValue(
      viewOf(state, 0),
      optionsOf(state, 0, 'move-blocker'),
      'merchant',
    );
    expect(chosen).toEqual({
      type: 'move-blocker',
      blocker: 'blocker',
      tile: ORE_FIVE,
    });
    expect(chosen).not.toEqual({
      type: 'move-blocker',
      blocker: 'blocker',
      tile: WHEAT_SIX,
    });
  });

  it('prefers the tile of the seat with the most points', () => {
    const table = withHand(withBuilding(withBuilding(makeMainPhase(0), 1, 30), 2, 33), 2, {
      wood: 2,
    });
    const state = awaiting(table, {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    const chosen = chooseOptionByValue(
      viewOf(state, 0),
      optionsOf(state, 0, 'move-blocker'),
      'merchant',
    );
    expect(chosen).toEqual({
      type: 'move-blocker',
      blocker: 'blocker',
      tile: ORE_FIVE,
    });
  });

  it('sends the pirate beside the most opponent ships and away from its own', () => {
    const sea = withShips(withShips(makeSeaMain(0), 1, [3]), 0, [9]);
    const state = awaiting(sea, {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker', 'pirate'],
    });
    const options = optionsOf(state, 0, 'move-blocker').filter(
      (option) => option.type === 'move-blocker' && option.blocker === 'pirate',
    );
    for (const listed of [options, options.toReversed()]) {
      const chosen = chooseOptionByValue(viewOf(state, 0), listed, 'merchant');
      expect(chosen?.type === 'move-blocker' && chosen.blocker).toBe('pirate');
      const tile = chosen?.type === 'move-blocker' ? chosen.tile : -1;
      expect(sea.board.edges[3]?.tiles).toContain(tile);
      expect(sea.board.edges[9]?.tiles).not.toContain(tile);
    }
    const classic = awaiting(makeMainPhase(0), {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    const pirateMoves: Action[] = [4, 5].map((target) => ({
      type: 'move-blocker',
      blocker: 'pirate',
      tile: target,
    }));
    expect(chooseOptionByValue(viewOf(classic, 0), pirateMoves, 'merchant')).toEqual(
      pirateMoves[0],
    );
  });

  it('weighs its own loss on a tile above the leader it would block there', () => {
    const table = [14, 0, 6].reduce(
      (state, vertex) => withBuilding(state, 0, vertex),
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 1, 25), 1, 17), 2, 37),
    );
    const state = awaiting(table, {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    const moves: Action[] = [BRICK_NINE, WOOD_THREE].map((tile) => ({
      type: 'move-blocker',
      blocker: 'blocker',
      tile,
    }));
    expect(chooseOptionByValue(viewOf(state, 0), moves, 'merchant')).toEqual(moves[1]);
  });

  it('finds the leader among the other seats, even when it leads itself', () => {
    const table = [0, 6, 3].reduce(
      (state, vertex) => withBuilding(state, 0, vertex),
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 1, 26), 1, 17), 2, 31),
    );
    const state = awaiting(table, {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    const moves: Action[] = [WHEAT_SIX_SOUTH, WHEAT_SIX].map((tile) => ({
      type: 'move-blocker',
      blocker: 'blocker',
      tile,
    }));
    expect(chooseOptionByValue(viewOf(state, 0), moves, 'merchant')).toEqual(moves[1]);
  });

  it('steals from the leader, then from the fullest hand', () => {
    const table = withHand(
      withHand(withHand(withBuilding(makeMainPhase(0), 1, 30), 1, { ore: 1 }), 2, { wood: 3 }),
      3,
      { wood: 5 },
    );
    const state = awaiting(table, {
      kind: 'steal',
      seat: 0,
      victims: [1, 2, 3],
    });
    const steals: Action[] = [1, 2, 3].map((victim) => ({
      type: 'steal',
      victim,
    }));
    expect(chooseOptionByValue(viewOf(state, 0), steals, 'merchant')).toEqual({
      type: 'steal',
      victim: 1,
    });
    expect(chooseOptionByValue(viewOf(state, 0), steals.slice(1), 'merchant')).toEqual({
      type: 'steal',
      victim: 3,
    });
    expect(
      chooseOptionByValue(viewOf(state, 0), [{ type: 'steal', victim: 9 }], 'merchant'),
    ).toEqual({ type: 'steal', victim: 9 });
  });

  it('gives up its poorest city to the barbarians and relocates a defender rather than lose it', () => {
    const view = viewOf(makeMainPhase(0), 0);
    expect(
      chooseOptionByValue(
        view,
        [
          { type: 'choose-pillaged-city', vertex: 30 },
          { type: 'choose-pillaged-city', vertex: 27 },
        ],
        'merchant',
      ),
    ).toEqual({ type: 'choose-pillaged-city', vertex: 27 });
    expect(
      chooseOptionByValue(
        view,
        [
          { type: 'relocate-defender', to: null },
          { type: 'relocate-defender', to: 12 },
        ],
        'merchant',
      ),
    ).toEqual({ type: 'relocate-defender', to: 12 });
  });

  it('takes the gold its next build needs', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, {
      wheat: 2,
      ore: 2,
    });
    const chosen = chooseOptionByValue(
      viewOf(ready, 0),
      [
        { type: 'choose-gold', resources: { wood: 1 } },
        { type: 'choose-gold', resources: { ore: 1 } },
      ],
      'builder',
    );
    expect(chosen).toEqual({ type: 'choose-gold', resources: { ore: 1 } });
    expect(chooseOptionByValue(viewOf(ready, 0), [], 'builder')).toBeUndefined();
  });
});

describe('the answers a bot gives to a progress card', () => {
  it('gives away the cards it values least and takes the ones it values most', () => {
    const view = viewOf(withHand(makeMainPhase(0), 0, { wood: 1, ore: 5 }), 0);
    const gives: readonly Action[] = [
      { type: 'give-cards', cards: { wood: 1 } },
      { type: 'give-cards', cards: { ore: 1 } },
    ];
    expect(chooseOptionByValue(view, gives, 'builder')).toEqual(gives[1]);
    const takes: readonly Action[] = [
      { type: 'take-cards', cards: { ore: 1 } },
      { type: 'take-cards', cards: { wood: 1 } },
    ];
    expect(chooseOptionByValue(view, takes, 'builder')).toEqual(takes[1]);
  });

  it('values a given commodity as the card it takes out of the hand', () => {
    const crowded = viewOf(withHand(makeMainPhase(0), 0, { wood: 4, ore: 3, coin: 1 }), 0);
    expect(scoreOption(crowded, { type: 'give-commodity', commodity: 'coin' }, 'builder')).toBe(
      scoreOption(crowded, { type: 'give-cards', cards: { coin: 1 } }, 'builder'),
    );
    expect(scoreOption(crowded, { type: 'give-commodity', commodity: null }, 'builder')).toBe(0);
  });

  it('lets its weakest defender change sides', () => {
    const state = withDefenders(makeCitiesMain(0), [
      makeDefender(0, 1, { level: 'strong' }),
      makeDefender(0, 2),
    ]);
    const removals: readonly Action[] = [
      { type: 'remove-defender', vertex: 1 },
      { type: 'remove-defender', vertex: 2 },
    ];
    expect(chooseOptionByValue(viewOf(state, 0), removals, 'cautious')).toEqual(removals[1]);
    expect(scoreOption(viewOf(state, 0), { type: 'remove-defender', vertex: 9 }, 'cautious')).toBe(
      0,
    );
    const plain = viewOf(makeMainPhase(0), 0);
    expect(scoreOption(plain, { type: 'remove-defender', vertex: 1 }, 'cautious')).toBe(0);
  });
});
