import { describe, expect, it } from 'vitest';
import type { LoopPunch } from '../punch/punch.types';
import {
  elapsedSinceRaceStartMs,
  listRunnerSlugCandidates,
  narrowRunnerKind,
  selectLowestFreeBib,
  slugifyDisplayName,
} from './runner.core';

// @FollowsBlueprint test-pure-unit
describe('slugifyDisplayName', () => {
  it('lowercases and replaces whitespace with dashes', () => {
    expect(slugifyDisplayName('Hugo Le Borso')).toBe('hugo-le-borso');
  });

  it('strips diacritics', () => {
    expect(slugifyDisplayName('Éloïse Aïn')).toBe('eloise-ain');
  });

  it('collapses runs of punctuation into a single dash', () => {
    expect(slugifyDisplayName("Marie-Hélène d'Aurillac")).toBe('marie-helene-d-aurillac');
  });

  it('trims leading and trailing dashes', () => {
    expect(slugifyDisplayName('  ---Bob---  ')).toBe('bob');
  });

  it('caps at 64 characters', () => {
    const veryLong = 'a'.repeat(120);
    expect(slugifyDisplayName(veryLong).length).toBeLessThanOrEqual(64);
  });

  it('builds the default slug from the name in lower case, without accents, one dash between words', () => {
    expect(slugifyDisplayName('  Éloïse   Le Bôrso!  ')).toBe('eloise-le-borso');
  });

  it('returns the empty string on whitespace-only input', () => {
    expect(slugifyDisplayName('   ')).toBe('');
  });
});

// @FollowsBlueprint test-pure-unit
describe('elapsedSinceRaceStartMs', () => {
  const start = new Date('2026-09-19T06:00:00+02:00');

  function buildPunch(
    runnerSlug: string,
    loopIndex: number,
    finishedAtIso: string,
    voidedAtIso: string | null = null,
  ): LoopPunch {
    return {
      id: `${runnerSlug}-${loopIndex}`,
      editionSlug: 'lepin-2026',
      runnerSlug,
      loopIndex,
      finishedAt: new Date(finishedAtIso),
      correctedAt: null,
      voidedAt: voidedAtIso === null ? null : new Date(voidedAtIso),
      source: 'admin',
      clientLat: null,
      clientLng: null,
      clientAccuracyM: null,
      distanceFromCenterM: null,
      userAgent: null,
      ranByAccountId: null,
    };
  }

  it('returns 0 when the runner has no punches', () => {
    expect(elapsedSinceRaceStartMs('alice', start, [])).toBe(0);
  });

  it('returns elapsed ms from start to the last valid punch', () => {
    const punches = [
      buildPunch('alice', 1, '2026-09-19T06:55:00+02:00'),
      buildPunch('alice', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const expectedMs = new Date('2026-09-19T07:55:00+02:00').getTime() - start.getTime();
    expect(elapsedSinceRaceStartMs('alice', start, punches)).toBe(expectedMs);
  });

  it('ignores voided punches', () => {
    const punches = [
      buildPunch('alice', 1, '2026-09-19T06:55:00+02:00'),
      buildPunch('alice', 2, '2026-09-19T07:55:00+02:00', '2026-09-19T08:00:00+02:00'),
    ];
    const expectedMs = new Date('2026-09-19T06:55:00+02:00').getTime() - start.getTime();
    expect(elapsedSinceRaceStartMs('alice', start, punches)).toBe(expectedMs);
  });

  it('ignores other runners', () => {
    const punches = [
      buildPunch('alice', 1, '2026-09-19T06:55:00+02:00'),
      buildPunch('bob', 2, '2026-09-19T07:55:00+02:00'),
    ];
    const expectedMs = new Date('2026-09-19T06:55:00+02:00').getTime() - start.getTime();
    expect(elapsedSinceRaceStartMs('alice', start, punches)).toBe(expectedMs);
  });
});

describe('listRunnerSlugCandidates', () => {
  it('offers the slug of the name, then the same with a counter from 2', () => {
    expect(listRunnerSlugCandidates('Camille Roux', 3)).toEqual([
      'camille-roux',
      'camille-roux-2',
      'camille-roux-3',
    ]);
  });

  it('keeps the counter inside the 64 characters a punch takes', () => {
    const candidates = listRunnerSlugCandidates('a'.repeat(80), 10);
    expect(candidates[0]).toBe('a'.repeat(64));
    expect(candidates[1]).toBe(`${'a'.repeat(62)}-2`);
    expect(candidates[9]).toBe(`${'a'.repeat(61)}-10`);
  });

  it('falls back to a plain word when the name keeps no slug character', () => {
    expect(listRunnerSlugCandidates('🦊', 1)).toEqual(['runner']);
  });
});

describe('selectLowestFreeBib', () => {
  it('takes the lowest bib of the range nobody claimed', () => {
    expect(selectLowestFreeBib([1, 2, 4], 1, 10)).toBe(3);
    expect(selectLowestFreeBib([1, 2, 3], 1001, 1999)).toBe(1001);
    expect(selectLowestFreeBib([1, 2], 1, 3)).toBe(3);
  });

  it('finds nothing once the range is full', () => {
    expect(selectLowestFreeBib([1, 2], 1, 2)).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('narrowRunnerKind', () => {
  it('keeps solo and relay, and reads anything else as no kind', () => {
    expect(narrowRunnerKind('solo')).toBe('solo');
    expect(narrowRunnerKind('relay')).toBe('relay');
    expect(narrowRunnerKind('duo')).toBeNull();
    expect(narrowRunnerKind(null)).toBeNull();
  });
});
