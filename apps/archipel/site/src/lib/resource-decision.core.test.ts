import type { Action } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import {
  findResourceDecisionAction,
  pickResource,
  selectResourceDecision,
} from './resource-decision.core';

const GOLD_WOOD_ORE: Action = { type: 'choose-gold', resources: { wood: 1, ore: 1 } };
const GOLD_TWO_ORE: Action = { type: 'choose-gold', resources: { ore: 2 } };
const AQUEDUCT_WOOL: Action = { type: 'choose-aqueduct-resource', resource: 'wool' };

// @FollowsBlueprint test-pure-unit
describe('selectResourceDecision', () => {
  it('asks for as many gold cards as each legal choice holds', () => {
    const view = makeFixtureView({ legalActions: [{ type: 'end-turn' }, GOLD_WOOD_ORE] });
    expect(selectResourceDecision(view)).toStrictEqual({ kind: 'choose-gold', required: 2 });
  });

  it('asks for one card for the aqueduct', () => {
    const view = makeFixtureView({ legalActions: [AQUEDUCT_WOOL] });
    expect(selectResourceDecision(view)).toStrictEqual({
      kind: 'choose-aqueduct-resource',
      required: 1,
    });
  });

  it('asks for nothing when neither choice is legal', () => {
    expect(selectResourceDecision(makeFixtureView({ legalActions: [] }))).toBeNull();
  });
});

describe('findResourceDecisionAction', () => {
  it('finds the gold choice that holds exactly the picked cards', () => {
    const legal = [{ type: 'end-turn' } as const, GOLD_TWO_ORE, GOLD_WOOD_ORE];
    expect(findResourceDecisionAction(legal, { ore: 1, wood: 1 })).toBe(GOLD_WOOD_ORE);
    expect(findResourceDecisionAction(legal, { ore: 2 })).toBe(GOLD_TWO_ORE);
    expect(findResourceDecisionAction(legal, { ore: 1 })).toBeNull();
  });

  it('finds the aqueduct choice of the picked resource', () => {
    expect(findResourceDecisionAction([AQUEDUCT_WOOL], { wool: 1 })).toBe(AQUEDUCT_WOOL);
    expect(findResourceDecisionAction([AQUEDUCT_WOOL], { wheat: 1 })).toBeNull();
  });
});

describe('pickResource', () => {
  it('adds the picked card until the required count is reached', () => {
    expect(pickResource({ ore: 1 }, 'ore', 2)).toStrictEqual({ ore: 2 });
    expect(pickResource({}, 'wood', 2)).toStrictEqual({ wood: 1 });
  });

  it('starts over once the pick is already full', () => {
    expect(pickResource({ ore: 2 }, 'wood', 2)).toStrictEqual({ wood: 1 });
  });
});
