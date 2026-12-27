import { digestTrack } from '@domain/track-digest.core';
import { describe, expect, it } from 'vitest';
import { makeEdition } from '../../../test/fixtures';
import { mergeSetupEdition } from './edition.core';

const SAVED = makeEdition({ status: 'setup' });
const SEEN = { ...SAVED, trackDigest: digestTrack(SAVED.gpx) };
const NEW_GPX = { ...SAVED.gpx, distanceMeters: 6_600, elevationGainMeters: 300 };

// @FollowsBlueprint test-pure-unit
describe('mergeSetupEdition', () => {
  it('keeps the saved track when the change carries none, whoever replaced it meanwhile', () => {
    const saved = { ...SAVED, gpx: NEW_GPX };
    const wanted = { ...SAVED, displayName: 'renamed' };
    const { merged, conflicts } = mergeSetupEdition({ seen: SEEN, wanted, newGpx: null, saved });
    expect(merged).toEqual({
      displayName: 'renamed',
      startsAt: SAVED.startsAt,
      endsAt: SAVED.endsAt,
      intervalMinutes: 60,
      gpx: NEW_GPX,
    });
    expect(conflicts).toEqual([]);
  });

  it('takes a new track over the one its author saw', () => {
    const { merged, conflicts } = mergeSetupEdition({
      seen: SEEN,
      wanted: SAVED,
      newGpx: NEW_GPX,
      saved: SAVED,
    });
    expect(merged.gpx).toBe(NEW_GPX);
    expect(conflicts).toEqual([]);
  });

  it.each([
    { distanceMeters: 5_900 },
    { elevationGainMeters: 260 },
    { trackJson: { points: [{ lat: 45.6, lng: 5.8 }, ...SAVED.gpx.trackJson.points] } },
  ])('names the track when another one, with %o, was saved meanwhile', (figures) => {
    const saved = { ...SAVED, gpx: { ...SAVED.gpx, ...figures } };
    expect(
      mergeSetupEdition({ seen: SEEN, wanted: SAVED, newGpx: NEW_GPX, saved }).conflicts,
    ).toEqual(['track']);
  });

  it('reads the same track sent twice as no conflict', () => {
    const saved = { ...SAVED, gpx: structuredClone(NEW_GPX) };
    expect(
      mergeSetupEdition({ seen: SEEN, wanted: SAVED, newGpx: NEW_GPX, saved }).conflicts,
    ).toEqual([]);
  });
});
