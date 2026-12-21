import { describe, expect, it } from 'vitest';
import { chooseGroupGameSettings, FIRST_GROUP_SETTINGS } from './group-game.core';

const LAST = {
  ...FIRST_GROUP_SETTINGS,
  mode: 'rush',
  expansions: ['sea'],
  seatCount: 3,
  pointTarget: 12,
  mapSeed: 'old-seed',
} as const;

// @FollowsBlueprint test-pure-unit
describe('the settings of a group next game', () => {
  it('replays the settings of the group last game on a new map', () => {
    const settings = chooseGroupGameSettings(LAST, 5);
    expect(settings).toStrictEqual({
      ...FIRST_GROUP_SETTINGS,
      mode: 'rush',
      expansions: ['sea'],
      seatCount: 3,
      pointTarget: 12,
    });
    expect(settings).not.toHaveProperty('mapSeed');
  });

  it('brings a point target lowered outside the lobby back inside its range', () => {
    expect(chooseGroupGameSettings({ ...LAST, pointTarget: 2 }, 2).pointTarget).toBe(3);
    expect(chooseGroupGameSettings({ ...LAST, pointTarget: 25 }, 2).pointTarget).toBe(20);
  });

  it('starts a group never played with a seat for each member, between two and six', () => {
    expect(chooseGroupGameSettings(null, 1).seatCount).toBe(2);
    expect(chooseGroupGameSettings(null, 3).seatCount).toBe(3);
    expect(chooseGroupGameSettings(null, 9).seatCount).toBe(6);
    expect(chooseGroupGameSettings(null, 3)).toStrictEqual({
      ...FIRST_GROUP_SETTINGS,
      seatCount: 3,
    });
  });
});
