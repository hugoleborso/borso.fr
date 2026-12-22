import { describe, expect, it } from 'vitest';
import { makeFixtureCache } from './game-cache.test-utils';
import { type PanelState, projectPanels } from './game-screen.core';
import { listDetailCells } from './seat-detail.core';

function makePanel(change: Partial<PanelState> = {}): PanelState {
  const [panel] = projectPanels(makeFixtureCache());
  if (panel === undefined) throw new RangeError('The fixture has no seat');
  return {
    ...panel,
    points: 5,
    handCount: 6,
    developmentCardCount: 1,
    roadLength: 7,
    playedKnights: 2,
    supply: { ...panel.supply, settlements: 3, cities: 4, roads: 9 },
    ...change,
  };
}

const COMMON_CELLS = [
  { concept: 'marker.victory-point', labelKey: 'sheet.points', value: 5, isGold: true },
  { concept: 'marker.hand', labelKey: 'sheet.cards', value: 6 },
  { concept: 'action.buy-development-card', labelKey: 'sheet.developmentCards', value: 1 },
  { concept: 'marker.road-length', labelKey: 'sheet.roadLength', value: 7 },
  { concept: 'development-card.knight', labelKey: 'sheet.knights', value: 2 },
  { concept: 'action.place-settlement', labelKey: 'sheet.settlements', value: 3 },
  { concept: 'action.place-city', labelKey: 'sheet.cities', value: 4 },
  { concept: 'action.place-road', labelKey: 'sheet.roads', value: 9 },
];

function readAwardCells(change: Partial<PanelState>) {
  return listDetailCells(makePanel(change)).slice(COMMON_CELLS.length);
}

// @FollowsBlueprint test-pure-unit
describe('listDetailCells', () => {
  it('shows what the seat holds and what it has left to build, with no merchant it does not hold', () => {
    expect(listDetailCells(makePanel())).toEqual(COMMON_CELLS);
  });

  it('adds each award the seat holds with its two points, and only while it is held', () => {
    const road = {
      concept: 'award.longest-road',
      labelKey: 'sheet.longestRoad',
      value: 2,
      isGold: true,
    };
    const army = {
      concept: 'award.largest-army',
      labelKey: 'sheet.largestArmy',
      value: 2,
      isGold: true,
    };
    expect(readAwardCells({ hasLongestRoad: true })).toEqual([road]);
    expect(readAwardCells({ hasLargestArmy: true })).toEqual([army]);
    expect(readAwardCells({ hasLongestRoad: true, hasLargestArmy: true })).toEqual([road, army]);
  });

  it('adds the point of the merchant to the sheet of its holder', () => {
    expect(listDetailCells(makePanel({ merchantPoints: 1 }))).toEqual([
      ...COMMON_CELLS,
      { concept: 'marker.merchant', labelKey: 'sheet.merchant', value: 1, isGold: true },
    ]);
  });
});
