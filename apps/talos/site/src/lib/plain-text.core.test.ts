import { describe, expect, it } from 'vitest';
import { buildPageNamer, dropLinksAndMarks, readTitleText } from './plain-text.core';

// @FollowsBlueprint test-pure-unit
describe('plain text', () => {
  it('keeps the words of a Markdown link and drops the marks around words', () => {
    expect(dropLinksAndMarks('**Un** `mot` et [Alice](/a) puis [Bob](/b)')).toBe(
      'Un mot et Alice puis Bob',
    );
    expect(dropLinksAndMarks('[](/a)rien')).toBe('rien');
  });

  it('reads a title with the name of the page in place of its path, or with the name written', () => {
    expect(
      readTitleText('Point **R&D** avec [[second-brain/personnes/alice-martin]] sur la serre'),
    ).toBe('Point R&D avec Alice Martin sur la serre');
    expect(readTitleText('Point avec [[second-brain/personnes/alice-martin|Alice]]')).toBe(
      'Point avec Alice',
    );
  });
});

const PAGE_TITLES = {
  'second-brain/personnes/berenice': 'Bérénice Castelnau',
  'second-brain/reunions/point': 'Point **R&D** [x] avec [[second-brain/personnes/berenice]]',
  'second-brain/reunions/suite': 'Suite de [[second-brain/reunions/point]]',
};

describe('the name of a page', () => {
  it('is its title in plain text, whatever the way its path is written', () => {
    const namePage = buildPageNamer(PAGE_TITLES);
    expect(namePage('second-brain/personnes/berenice')).toBe('Bérénice Castelnau');
    expect(namePage('/second-brain/personnes/berenice.md#faits')).toBe('Bérénice Castelnau');
    expect(namePage('second-brain/reunions/point')).toBe('Point R&D [x] avec Bérénice Castelnau');
  });

  it('stops at the titles named inside a title, so two titles naming each other end', () => {
    expect(buildPageNamer(PAGE_TITLES)('second-brain/reunions/suite')).toBe(
      'Suite de Point R&D [x] avec Berenice',
    );
  });

  it('is rebuilt from its path when the page does not exist', () => {
    expect(buildPageNamer(PAGE_TITLES)('a/alice-martin')).toBe('Alice Martin');
    expect(buildPageNamer()('a/alice-martin')).toBe('Alice Martin');
    expect(buildPageNamer(PAGE_TITLES, (path) => path)('gmail/1a')).toBe('gmail/1a');
  });

  it('takes the place of its path in a text, unless the writer gave a label', () => {
    expect(
      readTitleText(
        'Avec [[second-brain/personnes/berenice]] et [[second-brain/personnes/berenice|elle]]',
        PAGE_TITLES,
      ),
    ).toBe('Avec Bérénice Castelnau et elle');
  });
});
