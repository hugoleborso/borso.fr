import { describe, expect, it } from 'vitest';
import { ICON_OF_CONCEPT } from './game-icons.core';
import {
  FIGURE_OF_CONCEPT,
  isFigureConcept,
  listIconFigures,
  showCardByFigure,
} from './figure-icons.core';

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
  it('tells a build and the longest road from an award or a card that keeps its icon', () => {
    expect(isFigureConcept('action.place-road')).toBe(true);
    expect(isFigureConcept('award.longest-road')).toBe(true);
    expect(isFigureConcept('award.largest-army')).toBe(false);
    expect(isFigureConcept('progress-card.free-roads')).toBe(false);
    expect(isFigureConcept('development-card.road-building')).toBe(false);
  });
});

describe('showCardByFigure', () => {
  it('shows a card that gives a road, a wall or a city by that piece', () => {
    expect(showCardByFigure('development-card.road-building')).toBe('action.place-road');
    expect(showCardByFigure('progress-card.free-roads')).toBe('action.place-road');
    expect(showCardByFigure('progress-card.free-city-wall')).toBe('action.build-city-wall');
    expect(showCardByFigure('progress-card.cheaper-city')).toBe('action.place-city');
  });

  it('leaves any other card its own symbol', () => {
    expect(showCardByFigure('progress-card.remove-road')).toBe('progress-card.remove-road');
    expect(showCardByFigure('development-card.knight')).toBe('development-card.knight');
  });
});

describe('listIconFigures', () => {
  const foot = { x: 0, y: 0 };

  it('shows the longest road by one road, and the blockers by their pieces', () => {
    expect(listIconFigures('award.longest-road')).toEqual([{ sprite: 'road-rising', at: foot }]);
    expect(listIconFigures('piece.blocker')).toEqual([{ sprite: 'blocker', at: foot }]);
    expect(listIconFigures('piece.pirate')).toEqual([{ sprite: 'pirate', at: foot }]);
  });

  it('shows the length of a road by two joined roads, apart from the one road left to build', () => {
    expect(listIconFigures('marker.road-length')).toEqual([
      { sprite: 'road-rising', at: foot },
      { sprite: 'road-falling', at: { x: 0.5, y: 0 } },
    ]);
    expect(listIconFigures('action.place-road')).toHaveLength(1);
  });
});
