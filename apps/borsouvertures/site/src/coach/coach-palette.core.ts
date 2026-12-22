import type { CoachCharacterId } from './coach-character.core';

// @FollowsBlueprint satisfies-over-assertion
export const COACH_PALETTES = {
  fighter: {
    line: '#1c0932',
    skin: '#ffdf75',
    shade: '#e8ab3c',
    cloth: '#ff6f52',
    accent: '#c8f04a',
    shine: '#ffffff',
  },
  crown: {
    line: '#17155c',
    skin: '#ff8f2b',
    halo: '#ffffff',
    base: '#2f49f5',
    gold: '#ffd84d',
    cheek: '#ff9fd0',
    shine: '#ffffff',
  },
  flame: {
    line: '#5b2c26',
    skin: '#f0c98c',
    shade: '#c98a4e',
    belt: '#b2638f',
    outerFire: '#f2784b',
    middleFire: '#ffb05c',
    innerFire: '#ffe08a',
    marshmallow: '#fff6e0',
    toasted: '#e9b877',
    shine: 'none',
  },
  grenadine: {
    line: '#520527',
    skin: '#fff4f8',
    juice: '#c80b2f',
    fizz: '#ff8fa8',
    straw: '#ffe34d',
    cheek: '#ff8dbf',
    shine: '#ffffff',
  },
} as const satisfies Record<CoachCharacterId, Record<string, string>>;
