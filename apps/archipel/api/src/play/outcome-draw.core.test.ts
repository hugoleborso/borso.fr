import type { Action, RandomOutcome, ServerEvent } from '@domain/action.types';
import {
  makeCitiesRollPhase,
  withCities,
  withImprovement,
} from '@domain/cities/cities-fixture.test-utils';
import { EVENT_DIE_SIDES } from '@domain/cities/cities-setup.core';
import {
  makeRushWith,
  withBlockerMover,
} from '@domain/combinations/combination-fixture.test-utils';
import type { GameState } from '@domain/game-state.types';
import { IllegalStateError } from '@domain/illegal-state.core';
import { EVERY_DICE_PAIR } from '@domain/rules/dice.core';
import { makeLobby, makeMainPhase, MOMENT, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import {
  listHiddenTiles,
  listVerticesOfTile,
  makeSeaMain,
  withSea,
} from '@domain/sea/sea-fixture.test-utils';
import { describe, expect, it } from 'vitest';
import { applyEntry } from './record-draft.core';
import { drawOutcome, type PickIndex } from './outcome-draw.core';

const pickFirst: PickIndex = () => 0;
const pickLast: PickIndex = (size) => size - 1;
const SCIENCE_SIDE = EVENT_DIE_SIDES.indexOf('science');
const BARBARIAN_SIDE = EVENT_DIE_SIDES.indexOf('barbarians');
const DOUBLE_ONE = 0;

function pickBySize(chosen: Readonly<Record<number, number>>): PickIndex {
  return (size) => chosen[size] ?? 0;
}

function pickInTurn(indexes: readonly number[]): PickIndex {
  let next = 0;
  return () => {
    const index = indexes[next] ?? 0;
    next += 1;
    return index;
  };
}

function sciencePicks(cardIndexes: readonly number[]): PickIndex {
  return pickInTurn([DOUBLE_ONE, SCIENCE_SIDE, ...cardIndexes]);
}

function scienceRoll(): GameState {
  return withImprovement(withImprovement(makeCitiesRollPhase(1), 1, 'science', 1), 3, 'science', 2);
}

function isAccepted(state: GameState, entry: Action | ServerEvent, pick: PickIndex): boolean {
  const actor =
    'roster' in entry || entry.type === 'rush-rolled'
      ? { kind: 'clock' as const }
      : {
          kind: 'seat' as const,
          seat: state.turn?.seat ?? 0,
        };
  return (
    applyEntry(state, actor, entry, {
      records: [],
      revisionSeen: state.revision,
      at: MOMENT,
      pick,
    }).kind === 'applied'
  );
}

const EVERY_OUTCOME_KEY_A_RULE_MAY_REQUIRE: Readonly<Record<keyof RandomOutcome, true>> = {
  firstSeat: true,
  dice: true,
  eventDie: true,
  developmentCard: true,
  progressCards: true,
  stolenCards: true,
  revealedTiles: true,
};

function listRequiredOutcomeKeys(): string[] {
  return Object.keys(EVERY_OUTCOME_KEY_A_RULE_MAY_REQUIRE).toSorted();
}

// @FollowsBlueprint test-pure-unit
describe('drawOutcome', () => {
  it('draws the first seat among the seats of the game', () => {
    const sizes: number[] = [];
    const outcome = drawOutcome(
      makeLobby({ seatCount: 3 }),
      { type: 'game-started', roster: [] },
      (size) => {
        sizes.push(size);
        return 2;
      },
    );
    expect(outcome).toStrictEqual({ firstSeat: 2 });
    expect(sizes).toStrictEqual([3]);
  });

  it('draws the dice among every pair when no balanced deck is kept', () => {
    const sizes: number[] = [];
    const outcome = drawOutcome(makeMainPhase(), { type: 'roll' }, (size) => {
      sizes.push(size);
      return size - 1;
    });
    expect(outcome).toStrictEqual({ dice: EVERY_DICE_PAIR.at(-1) });
    expect(sizes).toStrictEqual([EVERY_DICE_PAIR.length]);
  });

  it('draws the dice from the balanced deck when the game keeps one', () => {
    const state = makeMainPhase();
    const balanced = {
      ...state,
      decks: { ...state.decks, balancedDice: [[2, 3] as const, [6, 6] as const] },
    };
    expect(drawOutcome(balanced, { type: 'roll' }, pickLast)).toStrictEqual({ dice: [6, 6] });
  });

  it('draws a development card weighted by what the deck holds', () => {
    const state = makeMainPhase();
    const deck = {
      ...state,
      decks: { ...state.decks, developmentCards: { knight: 1, monopoly: 2 } },
    };
    expect(drawOutcome(deck, { type: 'buy-development-card' }, pickFirst)).toStrictEqual({
      developmentCard: 'knight',
    });
    expect(drawOutcome(deck, { type: 'buy-development-card' }, pickLast)).toStrictEqual({
      developmentCard: 'monopoly',
    });
  });

  it('steals a card weighted by the hand of the victim', () => {
    const state = withHand(makeMainPhase(), 1, { brick: 1, ore: 2 });
    expect(drawOutcome(state, { type: 'steal', victim: 1 }, pickFirst)).toStrictEqual({
      stolenCards: [{ victim: 1, card: 'brick' }],
    });
    expect(drawOutcome(state, { type: 'steal', victim: 1 }, pickLast)).toStrictEqual({
      stolenCards: [{ victim: 1, card: 'ore' }],
    });
  });

  it('refuses to draw from an empty pile', () => {
    const state = withHand(makeMainPhase(), 1, {});
    expect(() => drawOutcome(state, { type: 'steal', victim: 1 }, pickFirst)).toThrow(
      IllegalStateError,
    );
    expect(() => drawOutcome(state, { type: 'steal', victim: 1 }, pickFirst)).toThrow(
      'Nothing to draw among 0',
    );
  });

  it('draws nothing for an entry with no random part', () => {
    expect(drawOutcome(makeMainPhase(), { type: 'end-turn' }, pickFirst)).toBeNull();
    expect(drawOutcome(makeMainPhase(), { type: 'seat-resumed', seat: 1 }, pickFirst)).toBeNull();
    expect(
      drawOutcome(
        makeMainPhase(),
        { type: 'seat-taken-over', seat: 1, reason: 'absent' },
        pickLast,
      ),
    ).toBeNull();
    expect(
      drawOutcome(makeMainPhase(), { type: 'build-window-closed', seat: 1 }, pickLast),
    ).toBeNull();
    expect(drawOutcome(makeMainPhase(), { type: 'offer-expired', offer: 1 }, pickLast)).toBeNull();
    expect(
      drawOutcome(makeMainPhase(), { type: 'place-settlement', vertex: 3 }, pickLast),
    ).toBeNull();
  });

  it('rolls the dice a progress card chose instead of drawing them', () => {
    const chosen = withCities(makeCitiesRollPhase(), { chosenDice: [5, 2] });
    const sizes: number[] = [];
    const outcome = drawOutcome(chosen, { type: 'roll' }, (size) => {
      sizes.push(size);
      return 0;
    });
    expect([outcome?.dice, sizes]).toStrictEqual([[5, 2], [EVENT_DIE_SIDES.length]]);
    expect(isAccepted(chosen, { type: 'roll' }, pickFirst)).toBe(true);
  });

  it('draws the reward card of the chosen deck for the seat that chose it, and for no clock', () => {
    const roller = makeCitiesRollPhase();
    const rolled = applyEntry(
      roller,
      { kind: 'seat', seat: roller.turn?.seat ?? 0 },
      { type: 'roll' },
      {
        records: [],
        revisionSeen: roller.revision,
        at: MOMENT,
        pick: pickBySize({ 6: BARBARIAN_SIDE }),
      },
    );
    if (rolled.kind !== 'applied') throw new Error('the roll is refused');
    const waiting: GameState = {
      ...rolled.state,
      phase: 'awaiting-decisions',
      pending: [{ kind: 'choose-progress-reward', seat: 2 }],
    };
    const reward = { type: 'choose-progress-reward', track: 'politics' } as const;
    expect(drawOutcome(waiting, reward, pickFirst, { kind: 'bot', seat: 2 })).toStrictEqual({
      progressCards: [{ seat: 2, card: 'blocker-sweep' }],
    });
    expect(() => drawOutcome(waiting, reward, pickFirst)).toThrow(IllegalStateError);
    expect(() => drawOutcome(waiting, reward, pickFirst, { kind: 'clock' })).toThrow(
      'A progress reward is drawn for a seat',
    );
    const drafted = applyEntry(waiting, { kind: 'seat', seat: 2 }, reward, {
      records: [],
      revisionSeen: waiting.revision,
      at: MOMENT,
      pick: pickFirst,
    });
    expect(drafted.kind === 'applied' ? drafted.record.outcome : null).toStrictEqual({
      progressCards: [{ seat: 2, card: 'blocker-sweep' }],
    });
  });

  it('draws the event die with the dice in a cities game, and no card on a barbarian side', () => {
    const outcome = drawOutcome(makeCitiesRollPhase(), { type: 'roll' }, pickFirst);
    expect(outcome).toStrictEqual({ dice: EVERY_DICE_PAIR[0], eventDie: 'barbarians' });
    expect(isAccepted(makeCitiesRollPhase(), { type: 'roll' }, pickFirst)).toBe(true);
  });

  it('draws a progress card for each seat the red die lets draw, the roller first', () => {
    const state = scienceRoll();
    const sizes: number[] = [];
    const pick = sciencePicks([0, 0]);
    const outcome = drawOutcome(state, { type: 'roll' }, (size) => {
      sizes.push(size);
      return pick(size);
    });
    expect(outcome).toStrictEqual({
      dice: EVERY_DICE_PAIR[DOUBLE_ONE],
      eventDie: 'science',
      progressCards: [
        { seat: 1, card: 'choose-dice' },
        { seat: 3, card: 'choose-dice' },
      ],
    });
    const deckSize = Object.values(state.cities?.progressDecks.science ?? {}).reduce(
      (total, count) => total + count,
      0,
    );
    expect(sizes).toStrictEqual([
      EVERY_DICE_PAIR.length,
      EVENT_DIE_SIDES.length,
      deckSize,
      deckSize - 1,
    ]);
    expect(isAccepted(state, { type: 'roll' }, sciencePicks([0, 0]))).toBe(true);
  });

  it('stops drawing progress cards when the deck runs out before the drawers do', () => {
    const state = withCities(scienceRoll(), {
      progressDecks: {
        science: { 'choose-dice': 1 },
        trade: {},
        politics: {},
      },
    });
    expect(drawOutcome(state, { type: 'roll' }, sciencePicks([0]))).toStrictEqual({
      dice: EVERY_DICE_PAIR[DOUBLE_ONE],
      eventDie: 'science',
      progressCards: [{ seat: 1, card: 'choose-dice' }],
    });
    expect(isAccepted(state, { type: 'roll' }, sciencePicks([0]))).toBe(true);
  });

  it('draws the rush roll with the dice, and with cities for the seat moving the blocker first', () => {
    const rush = makeRushGame();
    expect(drawOutcome(rush, { type: 'rush-rolled', interval: 0 }, pickLast)).toStrictEqual({
      dice: EVERY_DICE_PAIR.at(-1),
    });
    expect(isAccepted(rush, { type: 'rush-rolled', interval: 0 }, pickLast)).toBe(true);
    const cities = withImprovement(
      withImprovement(withBlockerMover(makeRushWith(['cities']), 2), 2, 'science', 1),
      0,
      'science',
      1,
    );
    const outcome: RandomOutcome | null = drawOutcome(
      cities,
      { type: 'rush-rolled', interval: 0 },
      sciencePicks([0, 0]),
    );
    expect(outcome?.progressCards?.map((draw) => draw.seat)).toStrictEqual([2, 0]);
    expect(isAccepted(cities, { type: 'rush-rolled', interval: 0 }, sciencePicks([0, 0]))).toBe(
      true,
    );
  });

  it('refuses to draw a rush roll for a game with no rush', () => {
    expect(() =>
      drawOutcome(makeMainPhase(), { type: 'rush-rolled', interval: 0 }, pickFirst),
    ).toThrow('A rush roll needs a rush running');
  });

  it('reveals each hidden tile a placement reaches from the hidden pool, a number for a producing one', () => {
    const state = withSea(makeSeaMain(), {
      hiddenTiles: { terrains: { sea: 1, wood: 1 }, numberTokens: [9] },
    });
    const hidden = listHiddenTiles(state);
    const vertex = listVerticesOfTile(state, hidden[0] ?? 0)[0] ?? 0;
    const reached = listHiddenTiles(state).filter((tile) =>
      listVerticesOfTile(state, tile).includes(vertex),
    );
    const outcome = drawOutcome(state, { type: 'place-settlement', vertex }, pickBySize({ 2: 0 }));
    expect(outcome?.revealedTiles?.map((reveal) => reveal.tile)).toStrictEqual(reached);
    expect(outcome?.revealedTiles?.[0]).toStrictEqual({
      tile: reached[0],
      terrain: 'wood',
      numberToken: 9,
    });
    const last = drawOutcome(state, { type: 'place-settlement', vertex }, pickLast);
    expect(last?.revealedTiles?.[0]).toStrictEqual({
      tile: reached[0],
      terrain: 'sea',
      numberToken: null,
    });
  });

  it('takes each revealed tile out of the hidden pool before drawing the next one', () => {
    const sea = withSea(makeSeaMain(), {
      hiddenTiles: { terrains: { wood: 1, brick: 1 }, numberTokens: [9, 4] },
    });
    const vertex = sea.board.vertices.find((candidate) => candidate.tiles.length === 2);
    const pair = vertex?.tiles ?? [];
    const state: GameState = {
      ...sea,
      board: {
        ...sea.board,
        tiles: sea.board.tiles.map((tile) =>
          pair.includes(tile.id) ? { ...tile, face: { kind: 'hidden' } } : tile,
        ),
      },
    };
    const outcome = drawOutcome(
      state,
      { type: 'place-settlement', vertex: vertex?.id ?? 0 },
      pickFirst,
    );
    expect(
      outcome?.revealedTiles?.map((reveal) => [reveal.terrain, reveal.numberToken]),
    ).toStrictEqual([
      ['wood', 9],
      ['brick', 4],
    ]);
    const last = drawOutcome(
      state,
      { type: 'place-settlement', vertex: vertex?.id ?? 0 },
      pickLast,
    );
    expect(
      last?.revealedTiles?.map((reveal) => [reveal.terrain, reveal.numberToken]),
    ).toStrictEqual([
      ['brick', 4],
      ['wood', 9],
    ]);
  });

  it('draws for every outcome the rules require of a record', () => {
    const drawn = new Set(
      [
        drawOutcome(makeLobby(), { type: 'game-started', roster: [] }, pickFirst),
        drawOutcome(scienceRoll(), { type: 'roll' }, sciencePicks([0, 0])),
        drawOutcome(makeMainPhase(), { type: 'buy-development-card' }, pickFirst),
        drawOutcome(
          withHand(makeMainPhase(), 1, { ore: 1 }),
          { type: 'steal', victim: 1 },
          pickFirst,
        ),
        drawOutcome(
          makeSeaMain(),
          {
            type: 'place-settlement',
            vertex:
              listVerticesOfTile(makeSeaMain(), listHiddenTiles(makeSeaMain())[0] ?? 0)[0] ?? 0,
          },
          pickFirst,
        ),
      ].flatMap((outcome) => Object.keys(outcome ?? {})),
    );
    expect(listRequiredOutcomeKeys().length).toBeGreaterThan(0);
    expect(listRequiredOutcomeKeys().filter((key) => !drawn.has(key))).toStrictEqual([]);
  });
});
