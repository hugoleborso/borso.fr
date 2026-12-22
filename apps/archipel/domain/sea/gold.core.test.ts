import { describe, expect, it } from 'vitest';
import { readNumberToken } from '../board/coast.core';
import { requireTile } from '../board/board-graph.core';
import type { GameState, PendingDecision } from '../game-state.types';
import { MOMENT, withBuilding } from '../rules/game-fixture.test-utils';
import { readCount } from '../rules/hand.core';
import { countGoldToChoose, prepareChooseGold, startGoldChoices } from './gold.core';
import { listTilesOf, listVerticesOfTile, makeSeaMain } from './sea-fixture.test-utils';

const BASE = makeSeaMain();
const GOLD = listTilesOf(BASE, 'gold')[0] ?? 0;
const OTHER_GOLD = listTilesOf(BASE, 'gold')[1] ?? 0;
const TOTAL = readNumberToken(requireTile(BASE.board, GOLD).face) ?? 0;
const OTHER_TOTAL = readNumberToken(requireTile(BASE.board, OTHER_GOLD).face) ?? 0;
const [CORNER = 0, , FAR_CORNER = 0] = listVerticesOfTile(BASE, GOLD);
const CHOOSE: PendingDecision = { kind: 'choose-gold', seat: 1, count: 2 };

function deciding(...pending: PendingDecision[]): GameState {
  return { ...BASE, phase: 'awaiting-decisions', pending };
}

function apply(state: GameState, seat: number, resources: Record<string, number>): GameState {
  return prepareChooseGold(state, seat, resources).apply({
    outcome: null,
    at: MOMENT,
    revision: 1,
  });
}

// @FollowsBlueprint test-pure-unit
describe('startGoldChoices', () => {
  it('asks each seat beside a rolled gold field for one card per settlement, two per city', () => {
    const state = withBuilding(withBuilding(BASE, 1, CORNER, 'city'), 2, FAR_CORNER);
    const started = startGoldChoices(state, TOTAL);
    expect(started.phase).toBe('awaiting-decisions');
    expect(started.pending).toEqual([
      { kind: 'choose-gold', seat: 1, count: 2 },
      { kind: 'choose-gold', seat: 2, count: 1 },
    ]);
  });

  it('asks nothing for another total, a gold field under the blocker or nobody beside it', () => {
    const state = withBuilding(BASE, 1, CORNER);
    expect(TOTAL).not.toBe(OTHER_TOTAL);
    expect(startGoldChoices(state, OTHER_TOTAL)).toBe(state);
    expect(startGoldChoices({ ...state, blocker: GOLD }, TOTAL)).toEqual({
      ...state,
      blocker: GOLD,
    });
    expect(startGoldChoices(BASE, TOTAL)).toBe(BASE);
  });
});

describe('countGoldToChoose', () => {
  it('asks for what the bank still holds when it holds fewer resources than the count', () => {
    expect(countGoldToChoose(BASE, CHOOSE)).toBe(2);
    const poor = { ...BASE, bank: { ore: 1, paper: 3 } };
    expect(countGoldToChoose(poor, CHOOSE)).toBe(1);
  });
});

describe('prepareChooseGold', () => {
  it('refuses outside a gold decision of this seat', () => {
    expect(prepareChooseGold(BASE, 1, { ore: 2 }).refusal).toBe('wrong-phase');
    expect(prepareChooseGold(deciding(CHOOSE), 2, { ore: 2 }).refusal).toBe('nothing-to-decide');
    const steal: PendingDecision = { kind: 'steal', seat: 1, victims: [0] };
    expect(prepareChooseGold(deciding(steal), 1, { ore: 2 }).refusal).toBe('nothing-to-decide');
    expect(prepareChooseGold(deciding(steal, CHOOSE), 1, { ore: 2 }).refusal).toBeNull();
  });

  it('refuses a choice of the wrong size, of commodities or of negative counts', () => {
    const state = deciding(CHOOSE);
    expect(prepareChooseGold(state, 1, { ore: 1 }).refusal).toBe('invalid-choice');
    expect(prepareChooseGold(state, 1, { ore: 3 }).refusal).toBe('invalid-choice');
    expect(prepareChooseGold(state, 1, { ore: 3, wood: -1 }).refusal).toBe('invalid-choice');
    const paper: Record<string, number> = { ore: 1, paper: 1 };
    expect(prepareChooseGold(state, 1, paper).refusal).toBe('invalid-choice');
  });

  it('refuses cards the bank does not hold', () => {
    const state = { ...deciding(CHOOSE), bank: { ore: 1, wood: 4 } };
    expect(prepareChooseGold(state, 1, { ore: 2 }).refusal).toBe('bank-empty');
    expect(prepareChooseGold(state, 1, { ore: 1, wood: 1 }).refusal).toBeNull();
  });

  it('gives the cards, and goes back to the turn once the last seat chose', () => {
    const other: PendingDecision = { kind: 'choose-gold', seat: 2, count: 1 };
    const first = apply(deciding(CHOOSE, other), 1, { ore: 1, wheat: 1 });
    expect(first.seats[1]?.hand).toEqual({ ore: 1, wheat: 1 });
    expect(readCount(first.bank, 'ore')).toBe(readCount(BASE.bank, 'ore') - 1);
    expect(first.pending).toEqual([other]);
    expect(first.phase).toBe('awaiting-decisions');
    const last = apply(first, 2, { wool: 1 });
    expect(last.pending).toEqual([]);
    expect(last.phase).toBe('main');
  });
});
