import { describe, expect, it } from 'vitest';
import { ICON_OF_CONCEPT } from './game-icons.core';
import { isFigureConcept, FIGURE_OF_CONCEPT } from './figure-icons.core';

// @FollowsBlueprint test-pure-unit
describe('FIGURE_OF_CONCEPT', () => {
  it('draws every build by the piece the board draws', () => {
    expect(FIGURE_OF_CONCEPT).toMatchObject({
      'action.place-road': 'road-rising',
      'action.place-settlement': 'settlement',
      'action.place-city': 'city',
      'action.place-ship': 'ship',
      'action.build-city-wall': 'walled-city',
      'action.build-defender': 'idle-defender',
    });
  });

  it('leaves no drawn icon behind for a concept a piece shows', () => {
    expect(Object.keys(ICON_OF_CONCEPT).filter(isFigureConcept)).toEqual([]);
  });
});

describe('isFigureConcept', () => {
  it('tells a build from an award or a card that keeps its icon', () => {
    expect(isFigureConcept('action.place-road')).toBe(true);
    expect(isFigureConcept('award.longest-road')).toBe(false);
    expect(isFigureConcept('progress-card.free-roads')).toBe(false);
  });
});
