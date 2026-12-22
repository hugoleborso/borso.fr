import { describe, expect, it } from 'vitest';
import { readTrainingDocuments, TRAINING_CONTENT_ROOT } from './training-files.adapter';
import { readWrittenContent } from './written-content-problems.core';

const MINIMUM_STRATEGY_CARDS = 40;
const MINIMUM_POSITION_TYPES = 24;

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
});
