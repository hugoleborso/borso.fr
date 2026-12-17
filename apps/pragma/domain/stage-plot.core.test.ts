import { describe, expect, it } from 'vitest';
import { isFixedStageObject, isStageObject, STAGE_OBJECTS } from './stage-plot.core';

// @FollowsBlueprint test-pure-unit
describe('isFixedStageObject', () => {
  it('keeps to the venue what is screwed to its walls and its ceiling', () => {
    expect(STAGE_OBJECTS.filter(isFixedStageObject)).toEqual([
      'left-wall-socket',
      'right-wall-socket',
      'stage-lights',
    ]);
  });

  it('leaves to the band an object they bring and an item with none', () => {
    expect(isFixedStageObject('lead-voice-mic')).toBe(false);
    expect(isFixedStageObject(null)).toBe(false);
  });
});

describe('STAGE_OBJECTS', () => {
  it('names each object once', () => {
    expect(new Set(STAGE_OBJECTS).size).toBe(STAGE_OBJECTS.length);
  });
});

describe('isStageObject', () => {
  it('knows the objects of the scene by name, and nothing else of it', () => {
    expect(isStageObject('console')).toBe(true);
    expect(isStageObject('musicians')).toBe(false);
  });
});
