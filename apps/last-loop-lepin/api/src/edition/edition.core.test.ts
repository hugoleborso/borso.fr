import { digestTrack } from '@domain/track-digest.core';
import { describe, expect, it } from 'vitest';
import { makeEdition } from '../../../test/fixtures';
import type { RaceEdition } from './edition.types';
import { mergeSetupEdition, selectCurrentEdition } from './edition.core';

const SAVED = makeEdition({ status: 'setup' });
const SEEN = { ...SAVED, trackDigest: digestTrack(SAVED.gpx) };
const NEW_GPX = { ...SAVED.gpx, distanceMeters: 6_600, elevationGainMeters: 300 };

const startingIn = (slug: string, status: RaceEdition['status'], month: string) =>
  makeEdition({
    slug,
    status,
    startsAt: new Date(`${month}-01T08:00:00Z`),
    endsAt: new Date(`${month}-01T20:00:00Z`),
  });
const SETUP_EARLY = startingIn('early', 'setup', '2026-03');
const SETUP_LATE = startingIn('late', 'setup', '2026-09');
const FINISHED_OLD = startingIn('old', 'finished', '2024-03');
const FINISHED_RECENT = startingIn('recent', 'finished', '2025-03');
const LIVE = startingIn('live', 'live', '2026-06');

// @FollowsBlueprint test-pure-unit
describe('selectCurrentEdition', () => {
  it.each([
    ['the live edition over any other', [SETUP_EARLY, FINISHED_RECENT, LIVE], LIVE],
    ['the setup edition starting soonest', [SETUP_LATE, FINISHED_RECENT, SETUP_EARLY], SETUP_EARLY],
    ['the finished edition that ended last', [FINISHED_OLD, FINISHED_RECENT], FINISHED_RECENT],
    ['nothing when there is no edition', [], null],
  ])('picks %s', (_case, editions, current) => {
    expect(selectCurrentEdition(editions)).toBe(current);
  });
});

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
