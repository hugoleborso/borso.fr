import { describe, expect, it } from 'vitest';
import english from './en.json';
import french from './fr.json';
import { diffCatalogues, isInParity, listIdenticalValueKeys } from './i18n-parity.core';

// @FollowsBlueprint test-i18n-parity
const REASON_EACH_KEY_READS_THE_SAME_IN_BOTH_LANGUAGES: Readonly<Record<string, string>> = {
  'account.registration.paid-edition':
    'the 3L race short name and a year placeholder, "3L {{year}}"',
  'account.registration.yes': '"OK" is the word the canvas uses in French too',
  'admin.config.station-km': 'a unit symbol and a placeholder, "km {{kilometres}}"',
  'admin.corrections.title': 'the same word with the same spelling',
  'admin.did-not-finish.segment.out': '"DNF" is the race acronym used in French too, with a count',
  'admin.failure-about': 'two placeholders around a dot',
  'admin.finish.out-count': 'a placeholder and the race code DNF, which both languages use',
  'admin.punch.ticket.punched': 'two placeholders and a slash, "{{punched}}/{{runners}}"',
  'admin.punch.ticket.top-minutes': 'a placeholder and the prime sign for minutes, "{{minutes}}′"',
  'admin.setup.edition-summary': 'two placeholders, "{{name}} · {{status}}"',
  'admin.setup.gpx-current': 'the GPX file format and two placeholders',
  'admin.setup.gpx-file-summary': 'an SI-style unit symbol, "{{name}} ({{kilobytes}} kB)"',
  'admin.setup.slug': '"slug" is the word used in French too',
  'admin.tab.corrections': 'the same word with the same spelling',
  'admin.title': '"admin" is the same short form in French',
  'archived-race.back': 'the same word with the same spelling',
  'archived-race.banner-archive': 'the same word, "Archive", then the date placeholder',
  'archived-race.banner-replay': '"Replay" is the word French uses too, then the date placeholder',
  'archived-race.speed-value': 'a multiplication sign and the speed placeholder',
  'archives.summary': 'two placeholders, "{{distance}} · {{elevation}}"',
  'archives.title': 'the same word with the same spelling',
  'common.distance': 'an SI unit symbol, "{{kilometres}} km"',
  'common.empty-value': 'an em dash, not a word',
  'common.error-detail': 'a bare placeholder',
  'course-map.summary': 'two placeholders, "{{distance}} · {{elevation}}"',
  'elevation.altitude': 'a placeholder and the unit symbol "m", "{{metres}} m"',
  'follow.sheet.distance': 'one placeholder and the unit "km", which both languages write the same',
  'live.filter.out': '"out" is the word French trail runners use for a runner who left the race',
  'live.focus.bib': 'a bare placeholder for a bib label such as "#17" or "R1"',
  'live.focus.distance': 'one placeholder and the unit "KM", which both languages write the same',
  'live.focus.margin-value': 'a placeholder and the unit abbreviation "min"',
  'live.race.solo': 'the same word with the same spelling',
  'live.relay.current-runner': 'a separator and the runner name, " · {{name}}"',
  'live.ticker.finishers_one':
    '"finisher" is the word French trail runners use for a runner who completed the race',
  'live.ticker.finishers_other':
    '"finisher" is the word French trail runners use for a runner who completed the race',
  'live.where.did-not-start': '"DNS" is the race acronym used in French too',
  'nav.archives': 'the same word with the same spelling',
  'nav.brand': 'the Last Loop Lépin brand',
  'nav.live': '"live" is the word used in French race coverage too',
  'payment.edition': 'the 3L race short name and a year placeholder, "3L {{year}}"',
  'payment.iban': '"IBAN" is the same acronym in French',
  'payment.wero': 'the Wero brand',
  'runner-profile.loop-duration': 'a symbol and a placeholder, "Δ {{duration}}"',
  'runner-profile.out-code.did-not-finish':
    'the race code DNF, which English and French runners both use',
  'runner-profile.out-code.did-not-start':
    'the race code DNS, which English and French runners both use',
  'shotgun.full.seats': 'two placeholders, "{{taken}}/{{count}}"',
  'shotgun.kind.solo': 'the same word with the same spelling',
  'shotgun.title': '"shotgun" is the word French runners use for a first-come registration',
  'shotgun.unit.hours': 'the unit symbol "H" reads the same in both languages',
  'shotgun.unit.minutes': 'the unit abbreviation "MIN" reads the same in both languages',
  'shotgun.unit.seconds': 'the unit symbol "S" reads the same in both languages',
  'spectator.figures.climb': 'a sign and a placeholder, "+{{metres}}"',
  'spectator.figures.kilometres': 'the unit symbol "km" reads the same in both languages',
  'spectator.figures.limit': 'a placeholder and the minute sign, "{{minutes}}′"',
  'spectator.figures.max': 'the abbreviation "max" reads the same in both languages',
  'spectator.figures.metres': 'the unit symbol "m" reads the same in both languages',
  'spectator.live': '"live" is the word used in French race coverage too',
  'spectator.location': 'the commune of Lépin-le-Lac',
  'team.full.seats': 'two placeholders, "{{count}}/{{size}}"',
  'waiver.translation': 'the English translation of the French waiver, shown as is in both locales',
  'waiver.translation-title':
    'labels the English translation, so it is written in English in both locales',
  'waiver.version': 'two placeholders, "Version {{version}} · {{hash}}"',
};

const KEYS_IDENTICAL_IN_BOTH_LANGUAGES = Object.keys(
  REASON_EACH_KEY_READS_THE_SAME_IN_BOTH_LANGUAGES,
);

describe('diffCatalogues', () => {
  it('finds the shipped catalogues in parity', () => {
    const diff = diffCatalogues(english, french);
    expect(diff).toEqual({ missingInEnglish: [], missingInFrench: [] });
    expect(isInParity(diff)).toBe(true);
  });

  it('reports a key present only in the French catalogue', () => {
    const diff = diffCatalogues({ shared: 'a' }, { shared: 'a', extra: 'b' });
    expect(diff).toEqual({ missingInEnglish: ['extra'], missingInFrench: [] });
    expect(isInParity(diff)).toBe(false);
  });

  it('reports a key present only in the English catalogue', () => {
    const diff = diffCatalogues({ shared: 'a', extra: 'b' }, { shared: 'a' });
    expect(diff).toEqual({ missingInEnglish: [], missingInFrench: ['extra'] });
    expect(isInParity(diff)).toBe(false);
  });

  it('reports both directions, each sorted', () => {
    const diff = diffCatalogues({ shared: 'a', zeta: 'z', alpha: 'a' }, { shared: 'a', beta: 'b' });
    expect(diff).toEqual({ missingInEnglish: ['beta'], missingInFrench: ['alpha', 'zeta'] });
    expect(isInParity(diff)).toBe(false);
  });
});

describe('listIdenticalValueKeys', () => {
  it('leaves the shipped catalogues with only the entries each carrying a recorded reason to read the same in both languages, an untranslated English string being a missed translation rather than a design choice', () => {
    expect(listIdenticalValueKeys(english, french)).toEqual(KEYS_IDENTICAL_IN_BOTH_LANGUAGES);
  });

  it('reports a nested key whose French value was copied from the English one', () => {
    const englishCatalogue = { page: { kept: 'Archives', copied: 'Setup' } };
    const frenchCatalogue = { page: { kept: 'Archives', copied: 'Setup' } };
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([
      'page.copied',
      'page.kept',
    ]);
  });

  it('ignores a key the French catalogue translates, and one it does not carry at all', () => {
    const englishCatalogue = { translated: 'Setup', orphan: 'Runners' };
    const frenchCatalogue = { translated: 'Configuration' };
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([]);
  });

  it('ignores a branch the French catalogue does not carry at all', () => {
    const englishCatalogue = { branch: { leaf: 'Setup' } };
    const frenchCatalogue = {};
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([]);
  });

  it('ignores a branch the French catalogue flattened into a string', () => {
    const englishCatalogue = { branch: { leaf: 'Setup' } };
    const frenchCatalogue = { branch: 'Configuration' };
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([]);
  });
});
