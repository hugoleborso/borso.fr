import { describe, expect, it } from 'vitest';
import {
  describeRegistrationsCard,
  isDrawHeld,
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

describe('describeRegistrationsCard', () => {
  const marc = { ...MARC, drawnAt: null };
  const CARD = {
    registrations: [marc],
    isOutOfReach: false,
    isWriting: false,
    query: '',
    isWinnersFilterOn: false,
  };

  it('lists who registered, and offers the search and the draw', () => {
    expect(describeRegistrationsCard(CARD)).toEqual({
      winnerCount: 0,
      hasWinners: false,
      isWinnersOnly: false,
      shown: [marc],
      isSearchShown: true,
      isEmptyNoted: false,
      isNoMatchNoted: false,
    });
  });

  it('passes on the search and the filter on winners', () => {
    const nina = { ...NINA, drawnAt: '2026-12-17T21:00:00.000Z' };
    const both = { ...CARD, registrations: [marc, nina] };
    expect(describeRegistrationsCard({ ...both, query: 'marc' }).shown).toEqual([marc]);
    expect(describeRegistrationsCard({ ...both, isWinnersFilterOn: true }).shown).toEqual([nina]);
  });

  it('draws nobody while a registration is being written', () => {
    expect(isDrawHeld(CARD)).toBe(false);
    expect(isDrawHeld({ ...CARD, isWriting: true })).toBe(true);
    expect(isDrawHeld({ ...CARD, isOutOfReach: true })).toBe(true);
    expect(isDrawHeld({ ...CARD, registrations: [] })).toBe(true);
    expect(isDrawHeld({ ...CARD, registrations: undefined })).toBe(true);
  });

  it('notes a search that matches nobody', () => {
    expect(describeRegistrationsCard({ ...CARD, query: 'zoe' })).toMatchObject({
      isEmptyNoted: false,
      isNoMatchNoted: true,
    });
  });

  it.each([undefined, []])('notes that nobody registered: %j', (registrations) => {
    expect(describeRegistrationsCard({ ...CARD, registrations })).toMatchObject({
      shown: [],
      isSearchShown: false,
      isEmptyNoted: true,
      isNoMatchNoted: false,
    });
  });

  it('shows nobody and claims nothing while the list is out of reach', () => {
    expect(describeRegistrationsCard({ ...CARD, isOutOfReach: true })).toMatchObject({
      shown: [],
      isEmptyNoted: false,
      isNoMatchNoted: false,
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
