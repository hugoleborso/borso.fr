import { describe, expect, it } from 'vitest';
import type { RaceEdition } from '../edition/edition.types';
import { decideCatchupTiming, selectSelfPunchAuthority, validatePunchTiming } from './punch.core';

const EDITION: RaceEdition = {
  slug: 'lepin-2026',
  displayName: '2026',
  startsAt: new Date('2026-09-19T06:00:00+02:00'),
  endsAt: new Date('2026-09-19T22:00:00+02:00'),
  sunriseAt: new Date('2026-09-19T07:15:00+02:00'),
  sunsetAt: new Date('2026-09-19T19:45:00+02:00'),
  intervalMinutes: 60,
  gpx: {
    distanceMeters: 5800,
    elevationGainMeters: 250,
    trackJson: { points: [{ lat: 45.55, lng: 5.78 }] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
  status: 'live',
};

// @FollowsBlueprint test-pure-unit
describe('validatePunchTiming', () => {
  it('rejects punches before the race starts', () => {
    const verdict = validatePunchTiming(EDITION, new Date('2026-09-19T05:30:00+02:00'));
    expect(verdict).toEqual({ ok: false, reason: 'race-not-started' });
  });

  it('rejects punches after the race ends', () => {
    const verdict = validatePunchTiming(EDITION, new Date('2026-09-19T22:30:00+02:00'));
    expect(verdict).toEqual({ ok: false, reason: 'race-finished' });
  });

  it('accepts a fresh punch in loop 1', () => {
    const verdict = validatePunchTiming(EDITION, new Date('2026-09-19T06:55:00+02:00'));
    expect(verdict).toEqual({ ok: true, loopIndex: 1 });
  });

  it('accepts a punch in loop 2 (after the first top)', () => {
    const verdict = validatePunchTiming(EDITION, new Date('2026-09-19T07:30:00+02:00'));
    expect(verdict).toEqual({ ok: true, loopIndex: 2 });
  });

  it('treats now === startsAt as the start of loop 1', () => {
    const verdict = validatePunchTiming(EDITION, EDITION.startsAt);
    expect(verdict).toEqual({ ok: true, loopIndex: 1 });
  });

  it('treats now === endsAt as still in-race (cutoff is strict-after)', () => {
    const verdict = validatePunchTiming(EDITION, EDITION.endsAt);
    expect(verdict.ok).toBe(true);
  });
});

const CAMILLE = { id: 'google-sub-camille', isOrganiser: false };
const BASILE = { id: 'google-sub-basile', isOrganiser: false };
const ORGANISER = { id: 'google-sub-organiser', isOrganiser: true };
const SOLO_RUNNER = { accountId: CAMILLE.id, teamId: null };
const HAND_KEYED_RUNNER = { accountId: null, teamId: null };
const RELAY_TEAM = { accountId: CAMILLE.id, teamId: 'team-lacustres' };
const RELAY_MEMBERS = [
  { slotIndex: 1, accountId: CAMILLE.id },
  { slotIndex: 2, accountId: 'google-sub-nina' },
];

// @FollowsBlueprint test-pure-unit
describe('selectSelfPunchAuthority', () => {
  it('lets a solo runner punch their own bib, with no relay runner recorded', () => {
    expect(selectSelfPunchAuthority(CAMILLE, SOLO_RUNNER, [], 1)).toEqual({
      ok: true,
      ranByAccountId: null,
    });
  });

  it('refuses another account on a solo bib', () => {
    expect(selectSelfPunchAuthority(BASILE, SOLO_RUNNER, [], null)).toEqual({
      ok: false,
      reason: 'not-your-bib',
    });
  });

  it('refuses every runner on a bib keyed by hand, and lets an organiser punch it', () => {
    expect(selectSelfPunchAuthority(CAMILLE, HAND_KEYED_RUNNER, [], null)).toEqual({
      ok: false,
      reason: 'not-your-bib',
    });
    expect(selectSelfPunchAuthority(ORGANISER, HAND_KEYED_RUNNER, [], null)).toEqual({
      ok: true,
      ranByAccountId: null,
    });
  });

  it('lets a relay member punch the team bib and record the member who ran', () => {
    expect(selectSelfPunchAuthority(CAMILLE, RELAY_TEAM, RELAY_MEMBERS, 2)).toEqual({
      ok: true,
      ranByAccountId: 'google-sub-nina',
    });
  });

  it('lets every relay member punch the team bib, not only the account the runner row names', () => {
    const nina = { id: 'google-sub-nina', isOrganiser: false };
    expect(selectSelfPunchAuthority(nina, RELAY_TEAM, RELAY_MEMBERS, 2)).toEqual({
      ok: true,
      ranByAccountId: 'google-sub-nina',
    });
  });

  it('asks a relay member to say who ran', () => {
    expect(selectSelfPunchAuthority(CAMILLE, RELAY_TEAM, RELAY_MEMBERS, null)).toEqual({
      ok: false,
      reason: 'ran-by-required',
    });
  });

  it('refuses a relay runner in a slot nobody holds', () => {
    expect(selectSelfPunchAuthority(CAMILLE, RELAY_TEAM, RELAY_MEMBERS, 3)).toEqual({
      ok: false,
      reason: 'ran-by-not-in-team',
    });
  });

  it('refuses an account outside the relay team', () => {
    expect(selectSelfPunchAuthority(BASILE, RELAY_TEAM, RELAY_MEMBERS, 1)).toEqual({
      ok: false,
      reason: 'not-your-bib',
    });
  });

  it('lets an organiser punch a relay bib with or without naming who ran', () => {
    expect(selectSelfPunchAuthority(ORGANISER, RELAY_TEAM, RELAY_MEMBERS, null)).toEqual({
      ok: true,
      ranByAccountId: null,
    });
    expect(selectSelfPunchAuthority(ORGANISER, RELAY_TEAM, RELAY_MEMBERS, 2)).toEqual({
      ok: true,
      ranByAccountId: 'google-sub-nina',
    });
  });
});

describe('decideCatchupTiming', () => {
  const DURING_LOOP_2 = new Date('2026-09-19T07:30:00+02:00');

  it('dates a missed loop at its very last millisecond', () => {
    expect(decideCatchupTiming(EDITION, 1, DURING_LOOP_2)).toEqual({
      ok: true,
      finishedAt: new Date('2026-09-19T06:59:59.999+02:00'),
    });
  });

  it('takes the loop being run, and refuses the one after it', () => {
    expect(decideCatchupTiming(EDITION, 2, DURING_LOOP_2).ok).toBe(true);
    expect(decideCatchupTiming(EDITION, 3, DURING_LOOP_2)).toEqual({
      ok: false,
      reason: 'race-not-started',
    });
  });
});
