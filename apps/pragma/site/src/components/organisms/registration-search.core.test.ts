import { describe, expect, it } from 'vitest';
import {
  filterRegistrations,
  isWinner,
  selectRegistrationsView,
  selectRemovalQuestionKey,
} from './registration-search.core';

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

describe('selectRegistrationsView', () => {
  const DRAWN_AT = '2026-12-17T21:00:00.000Z';
  const heloise = { ...HELOISE, drawnAt: DRAWN_AT };
  const marc = { ...MARC, drawnAt: null };
  const nina = { ...NINA, drawnAt: DRAWN_AT };
  const everyone = [heloise, marc, nina];

  it('reads a sign-up drawn at some time as a winner', () => {
    expect(isWinner(heloise)).toBe(true);
    expect(isWinner(marc)).toBe(false);
  });

  it('counts the winners and shows everyone while the filter is off', () => {
    expect(selectRegistrationsView(everyone, '', false)).toStrictEqual({
      winnerCount: 2,
      hasWinners: true,
      isWinnersOnly: false,
      shown: everyone,
    });
  });

  it('shows the winners alone once the filter is on, and searches inside them', () => {
    expect(selectRegistrationsView(everyone, '', true)).toStrictEqual({
      winnerCount: 2,
      hasWinners: true,
      isWinnersOnly: true,
      shown: [heloise, nina],
    });
    expect(selectRegistrationsView(everyone, 'nina', true).shown).toStrictEqual([nina]);
    expect(selectRegistrationsView(everyone, 'marc', true).shown).toStrictEqual([]);
  });

  it('shows everyone again when the last winner is gone, though the filter was left on', () => {
    expect(selectRegistrationsView([marc], '', true)).toStrictEqual({
      winnerCount: 0,
      hasWinners: false,
      isWinnersOnly: false,
      shown: [marc],
    });
  });
});

describe('selectRemovalQuestionKey', () => {
  it('says the song stays only for who wished for one', () => {
    expect(selectRemovalQuestionKey({ wishedSong: null })).toBe(
      'sessions.registrationRemoveConfirm',
    );
    expect(selectRemovalQuestionKey({ wishedSong: { title: 'Helpless' } })).toBe(
      'sessions.registrationWithSongRemoveConfirm',
    );
  });
});
