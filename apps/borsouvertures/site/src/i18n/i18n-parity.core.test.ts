import { describe, expect, it } from 'vitest';
import english from './en.json';
import french from './fr.json';
import { areCataloguesInParity, diffCatalogues, listIdenticalValueKeys } from './i18n-parity.core';

interface CatalogueTree {
  readonly [key: string]: string | CatalogueTree;
}

/**
 * @Blueprint test-i18n-parity
 * @BlueprintName Catalogue Parity Test
 * @BlueprintUsage Use as the sibling test of the parity gate, so an untranslated string cannot merge.
 * @BlueprintDescription Asserts the shipped catalogues against the gate twice: once for key parity, and once for value parity by comparing the identical value list to this named allowlist with `toEqual`. The equality is exact in both directions, so a newly copied English value fails the test and a translated entry left in the allowlist fails it too, which is what stops the list rotting. The allowlist is a record whose value is the reason that key reads the same in both languages, so adding one is a claim a reviewer can check rather than a silent suppression. The failure cases use small literal catalogues rather than the shipped ones, so they stay readable and cannot drift.
 */
const IDENTICAL_VALUE_REASON_BY_KEY: Readonly<Record<string, string>> = {
  'coach.home.mission-count': 'two numbers and a slash',
  'coach.home.today-points': 'two numbers and a slash',
  'common.value.none': 'an em dash, not a word',
  'credits.lichess.licence': 'CC0 1.0, the name of a licence',
  'credits.lichess.name': 'the name of the Lichess dataset, a proper noun',
  'credits.sections.lichess': 'the Lichess brand, a proper noun, naming its credits tab',
  'credits.sections.stockfish': 'the Stockfish engine, a proper noun, naming its credits tab',
  'credits.stockfish.licence': 'GPL-3.0, the name of a licence',
  'credits.stockfish.name': 'the Stockfish name and its version number',
  'credits.wikipedia.licence': 'CC BY-SA 4.0, the name of a licence',
  'decks.screen-sections.decks': 'deck, the word French players use',
  'drills.vision.tap.prompt': 'the name of a square',
  'games.cadence.blitz': 'blitz, the same word in French',
  'games.cadence.bullet': 'bullet, the word French players use',
  'games.grade.excellent': 'excellent, the same word in French',
  'games.page.facts': 'four values between middle dots',
  'games.page.graded-position': 'a grade, a middle dot and two numbers',
  'games.page.position': 'two numbers and a slash',
  'games.row.facts': 'three values between middle dots',
  'games.row.opponent': 'a name and a number in brackets',
  'games.site.chesscom': 'the Chess.com brand, a proper noun',
  'games.site.lichess': 'the Lichess brand, a proper noun',
  'games.time-class.blitz': 'blitz, the same word in French, and a number',
  'games.time-class.bullet': 'bullet, the word French players use, and a number',
  'looks.combo': 'French players say "combo" too',
  'looks.credits.classic.link': 'the address of a site',
  'looks.credits.engraved.link': 'the address of a site',
  'looks.credits.font-awesome.licence': 'CC BY 4.0, the name of a licence',
  'looks.credits.font-awesome.link': 'the address of a site',
  'looks.credits.font-awesome.name': 'Font Awesome Free, a proper noun',
  'looks.credits.papercut.licence': 'CC BY 4.0, the name of a licence',
  'looks.credits.papercut.link': 'the address of a site',
  'looks.credits.puzzles.link': 'the address of a site',
  'looks.credits.tournament.link': 'the address of a site',
  'progress.openings.cadence.blitz': 'blitz, the chess word used in French',
  'progress.openings.cadence.bullet': 'bullet, the chess word used in French',
  'progress.unknown': 'a question mark, for a rating not known yet',
  'review.progress': 'a deck name, a middle dot and two numbers, with no word of its own',
  'tab-bar.coach': 'coach, the same word in French',
  'top-bar.board-style.theme.chesscom': 'the Chess.com brand, a proper noun',
  'top-bar.board-style.theme.lichess': 'the Lichess brand, a proper noun',
  'top-bar.brand': 'the Borsouvertures brand',
  'top-bar.daily-goal.points': 'a figure and « points », spelled the same in both languages',
  'top-bar.language.english': 'the EN language tag',
  'top-bar.language.french': 'the FR language tag',
  'train.rating.known': 'a number',
  'train.skill.vision': 'vision, the same word in French',
  'training.analysis.solution': 'solution, the same word in French',
  'training.gain': 'a plus sign and a number',
  'training.goal.value': 'two numbers and a slash',
  'training.squares-found': 'two numbers and a slash',
  'training.summary.combo-value': 'a multiplication sign and a number',
  'training.summary.points': 'a plus sign and a number',
  'training.summary.share': 'two numbers and a slash',
};

const KEYS_IDENTICAL_IN_BOTH_LANGUAGES: readonly string[] = Object.keys(
  IDENTICAL_VALUE_REASON_BY_KEY,
);

const LONGEST_TEXT = 80;
const PLACEHOLDER = /\{\{[^}]*\}\}|\$t\([^)]*\)/gu;
const LICENCE_TEXTS = 'credits.';

function listTexts(tree: CatalogueTree, prefix = ''): readonly (readonly [string, string])[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as const]
      : listTexts(value, `${prefix}${key}.`),
  );
}

describe('the shipped texts', () => {
  it.each([
    ['English', english],
    ['French', french],
  ])('hold 80 characters at most in %s, the licence texts aside', (_language, catalogue) => {
    const longKeys = listTexts(catalogue)
      .filter(([key]) => !key.startsWith(LICENCE_TEXTS))
      .filter(([, text]) => text.replaceAll(PLACEHOLDER, '').trim().length > LONGEST_TEXT)
      .map(([key]) => key);
    expect(longKeys).toEqual([]);
  });
});

describe('diffCatalogues', () => {
  it('reports the shipped catalogues as being in parity', () => {
    const difference = diffCatalogues(english, french);
    expect(difference).toEqual({ missingInEnglish: [], missingInFrench: [] });
    expect(areCataloguesInParity(difference)).toBe(true);
  });

  it('reports a key present in French only', () => {
    const difference = diffCatalogues({ shared: 'a' }, { shared: 'a', extra: 'b' });
    expect(difference).toEqual({ missingInEnglish: ['extra'], missingInFrench: [] });
    expect(areCataloguesInParity(difference)).toBe(false);
  });

  it('reports a key present in English only', () => {
    const difference = diffCatalogues({ shared: 'a', extra: 'b' }, { shared: 'a' });
    expect(difference).toEqual({ missingInEnglish: [], missingInFrench: ['extra'] });
    expect(areCataloguesInParity(difference)).toBe(false);
  });

  it('reports both directions in sorted order', () => {
    const difference = diffCatalogues(
      { shared: 'a', zebra: 'z', apple: 'a' },
      { shared: 'a', yak: 'y' },
    );
    expect(difference).toEqual({
      missingInEnglish: ['yak'],
      missingInFrench: ['apple', 'zebra'],
    });
  });
});

describe('listIdenticalValueKeys', () => {
  it('leaves the shipped catalogues with only the deliberately identical entries', () => {
    expect(listIdenticalValueKeys(english, french)).toEqual(KEYS_IDENTICAL_IN_BOTH_LANGUAGES);
  });

  it('reports a nested key whose French value was copied from the English one', () => {
    const englishCatalogue = { page: { kept: 'ECO', copied: 'Board' } };
    const frenchCatalogue = { page: { kept: 'ECO', copied: 'Board' } };
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([
      'page.copied',
      'page.kept',
    ]);
  });

  it('ignores a key the French catalogue translates, and one it does not carry at all', () => {
    const englishCatalogue = { translated: 'Board', orphan: 'Move' };
    const frenchCatalogue = { translated: 'Échiquier' };
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([]);
  });

  it('ignores a branch the French catalogue flattened into a string', () => {
    const englishCatalogue = { branch: { leaf: 'Board' } };
    const frenchCatalogue = { branch: 'Échiquier' };
    expect(listIdenticalValueKeys(englishCatalogue, frenchCatalogue)).toEqual([]);
  });

  it('ignores a branch the French catalogue does not carry at all', () => {
    const englishCatalogue = { branch: { leaf: 'Board' } };
    expect(listIdenticalValueKeys(englishCatalogue, {})).toEqual([]);
  });
});
