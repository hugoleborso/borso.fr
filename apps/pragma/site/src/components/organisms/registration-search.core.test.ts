import { describe, expect, it } from 'vitest';
import { filterRegistrations } from './registration-search.core';

const HELOISE = { id: 'a', firstName: 'Héloïse', email: 'helo@example.org' };
const MARC = { id: 'b', firstName: 'Marc', email: 'marc.dupont@example.org' };
const NINA = { id: 'c', firstName: 'Nina', email: 'NINA.LOUIS@Example.org' };
const EVERYONE = [HELOISE, MARC, NINA];

// @FollowsBlueprint test-pure-unit
describe('filterRegistrations', () => {
  it('keeps every registration, in order, when the search is empty or blank', () => {
    expect(filterRegistrations(EVERYONE, '')).toBe(EVERYONE);
    expect(filterRegistrations(EVERYONE, '   ')).toBe(EVERYONE);
  });

  it('matches the first name ignoring case and accents', () => {
    expect(filterRegistrations(EVERYONE, 'HELOI')).toEqual([HELOISE]);
    expect(filterRegistrations([MARC, { ...MARC, id: 'd', firstName: 'Éloi' }], 'eloi')).toEqual([
      { ...MARC, id: 'd', firstName: 'Éloi' },
    ]);
  });

  it('matches an accented search against a plain name', () => {
    expect(filterRegistrations(EVERYONE, 'Mârc')).toEqual([MARC]);
  });

  it('matches the email, ignoring case and the spaces around the search', () => {
    expect(filterRegistrations(EVERYONE, '  dupont ')).toEqual([MARC]);
    expect(filterRegistrations(EVERYONE, 'nina.louis@example')).toEqual([NINA]);
  });

  it('matches several registrations and drops those matching nothing', () => {
    expect(filterRegistrations(EVERYONE, 'example.org')).toEqual(EVERYONE);
    expect(filterRegistrations(EVERYONE, 'zoe')).toEqual([]);
  });
});
