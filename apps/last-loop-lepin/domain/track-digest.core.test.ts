import { describe, expect, it } from 'vitest';
import { digestTrack } from './track-digest.core';

const START = { lat: 45.55, lng: 5.78 };
const TOP = { lat: 45.56, lng: 5.79 };
const LAKE = { lat: 45.54, lng: 5.77 };
const TRACK = {
  distanceMeters: 5_800,
  elevationGainMeters: 250,
  trackJson: { points: [START, TOP, LAKE, START] },
};

// @FollowsBlueprint test-pure-unit
describe('digestTrack', () => {
  it('gives one track one digest', () => {
    expect(digestTrack(TRACK)).toBe(1_627_175_943);
    expect(digestTrack({ ...TRACK, trackJson: { points: [...TRACK.trackJson.points] } })).toBe(
      digestTrack(TRACK),
    );
  });

  it.each([
    ['run the other way round', { trackJson: { points: [START, LAKE, TOP, START] } }],
    ['of another length', { distanceMeters: 5_801 }],
    ['with another climb', { elevationGainMeters: 251 }],
  ])('tells apart a track %s', (_difference, change) => {
    expect(digestTrack({ ...TRACK, ...change })).not.toBe(digestTrack(TRACK));
  });
});
