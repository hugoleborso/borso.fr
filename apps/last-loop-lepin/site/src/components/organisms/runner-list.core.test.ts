import { describe, expect, it } from 'vitest';
import type { RankedRunnerDto, RunnerStatusDto } from '../../lib/race.types';
import {
  countRunnerList,
  filterRunnerList,
  listRunnerListFilters,
  selectRaceKind,
} from './runner-list.core';

function runner(
  slug: string,
  displayName: string,
  bib: number | null,
  status: RunnerStatusDto = { kind: 'in-race', lastLoop: 3 },
): RankedRunnerDto {
  return {
    runner: { editionSlug: 'lepin-2027', slug, displayName, photoKey: null, bib },
    rank: 1,
    status,
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

const RANKED = [
  runner('mathis', 'Mathis', 9),
  runner('chloe', 'Chloé', 4),
  runner('ines', 'Inès', 14, { kind: 'dnf', outAtLoop: 13, reason: 'manual' }),
  runner('lea', 'Léa', null),
];

const NOBODY: ReadonlySet<string> = new Set();

// @FollowsBlueprint test-pure-unit
describe('filterRunnerList', () => {
  it('lists the runners still in race, followed ones first', () => {
    const listed = filterRunnerList(RANKED, {
      filter: 'all',
      search: '',
      followedSlugs: new Set(['lea']),
    });
    expect(listed.map((entry) => entry.runner.slug)).toEqual(['lea', 'mathis', 'chloe']);
  });

  it('lists only the followed runners, in race or out', () => {
    const listed = filterRunnerList(RANKED, {
      filter: 'followed',
      search: '',
      followedSlugs: new Set(['ines', 'chloe']),
    });
    expect(listed.map((entry) => entry.runner.slug)).toEqual(['chloe', 'ines']);
  });

  it('lists only the runners out of the race', () => {
    const listed = filterRunnerList(RANKED, { filter: 'out', search: '', followedSlugs: NOBODY });
    expect(listed.map((entry) => entry.runner.slug)).toEqual(['ines']);
  });

  it('finds a runner by name without accents or by exact bib', () => {
    const byName = filterRunnerList(RANKED, {
      filter: 'all',
      search: ' chloe ',
      followedSlugs: NOBODY,
    });
    const byBib = filterRunnerList(RANKED, { filter: 'all', search: '9', followedSlugs: NOBODY });
    const byNameWithAccentInside = filterRunnerList(RANKED, {
      filter: 'all',
      search: 'lea',
      followedSlugs: NOBODY,
    });
    expect(byName.map((entry) => entry.runner.slug)).toEqual(['chloe']);
    expect(byNameWithAccentInside.map((entry) => entry.runner.slug)).toEqual(['lea']);
    expect(byBib.map((entry) => entry.runner.slug)).toEqual(['mathis']);
  });
});

describe('filterRunnerList with relay teams', () => {
  const teams = [runner('lacustres', 'Les Lacustres', 1001), runner('raclette', 'Raclette', 1010)];

  it('finds a relay team by its R bib, in either case', () => {
    const upper = filterRunnerList(teams, { filter: 'all', search: 'R1', followedSlugs: NOBODY });
    const lower = filterRunnerList(teams, { filter: 'all', search: 'r10', followedSlugs: NOBODY });
    expect(upper.map((entry) => entry.runner.slug)).toEqual(['lacustres']);
    expect(lower.map((entry) => entry.runner.slug)).toEqual(['raclette']);
  });

  it('does not take the number inside an R bib for a solo bib', () => {
    const listed = filterRunnerList(teams, { filter: 'all', search: '1', followedSlugs: NOBODY });
    expect(listed).toEqual([]);
  });

  it('never matches a runner who has no bib on the bib search', () => {
    const listed = filterRunnerList(RANKED, {
      filter: 'all',
      search: 'null',
      followedSlugs: NOBODY,
    });
    expect(listed).toEqual([]);
  });

  it('accepts a solo bib written with its hash', () => {
    const listed = filterRunnerList(RANKED, { filter: 'all', search: '#9', followedSlugs: NOBODY });
    expect(listed.map((entry) => entry.runner.slug)).toEqual(['mathis']);
  });
});

describe('countRunnerList', () => {
  it('counts the runners in race and out', () => {
    expect(countRunnerList(RANKED)).toEqual({ inRace: 3, out: 1 });
  });
});

describe('selectRaceKind', () => {
  it('keeps the requested ranking when relay teams exist', () => {
    expect(selectRaceKind('relay', 2)).toBe('relay');
  });

  it('falls back to solo when the edition has no relay team', () => {
    expect(selectRaceKind('relay', 0)).toBe('solo');
  });
});

// @FollowsBlueprint test-pure-unit
describe('listRunnerListFilters', () => {
  it('offers the followed filter only where following is possible', () => {
    expect(listRunnerListFilters(true)).toEqual(['all', 'followed', 'out']);
    expect(listRunnerListFilters(false)).toEqual(['all', 'out']);
  });
});
