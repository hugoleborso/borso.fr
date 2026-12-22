import { describe, expect, it } from 'vitest';
import { readTrainingDocuments, TRAINING_CONTENT_ROOT } from './training-files.adapter';
import { readWrittenContent, TWIN_PLANS } from './written-content-problems.core';

const MINIMUM_STRATEGY_CARDS = 40;
const MINIMUM_POSITION_TYPES = 24;
const PLANS_PER_CARD = 4;

// @FollowsBlueprint test-pure-unit
describe('the written training content', () => {
  it('holds no illegal position, missing language, repeated id, lost answer or long text', () => {
    expect(readWrittenContent(readTrainingDocuments(TRAINING_CONTENT_ROOT)).problems).toEqual([]);
  });

  it('holds enough strategy cards and position types to train on', () => {
    const { content } = readWrittenContent(readTrainingDocuments(TRAINING_CONTENT_ROOT));
    expect(content.strategy?.length).toBeGreaterThanOrEqual(MINIMUM_STRATEGY_CARDS);
    expect(content.patterns?.length).toBeGreaterThanOrEqual(MINIMUM_POSITION_TYPES);
  });

  it('offers four plans on every card, and makes every plan right on at least one', () => {
    const { content } = readWrittenContent(readTrainingDocuments(TRAINING_CONTENT_ROOT));
    const strategy = content.strategy ?? [];
    const rightPlanIds = new Set(strategy.map((entry) => entry.planAnswerId));
    const catalogueIds = content.plans?.map((plan) => plan.id) ?? [];
    expect(strategy.filter((entry) => entry.plans.length !== PLANS_PER_CARD)).toEqual([]);
    expect(catalogueIds.filter((id) => !rightPlanIds.has(id))).toEqual([]);
    const twinIds = TWIN_PLANS.flat();
    expect(twinIds.filter((id) => !catalogueIds.includes(id))).toEqual([]);
  });
});
