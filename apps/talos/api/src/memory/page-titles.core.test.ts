import { describe, expect, it } from 'vitest';
import {
  listPathsInTexts,
  listPathsInTitles,
  projectStoredTitles,
  selectPageTitles,
} from './page-titles.core';

describe('projectStoredTitles', () => {
  it('reads the title line, then the stored title, then the end of the path', () => {
    const titles = projectStoredTitles([
      { slug: 'p/berenice', title: 'Autre nom', head: '# Bérénice Castelnau\n\n## En bref' },
      { slug: 'e/devis', title: ' Envoyer le devis ', head: 'Sans titre' },
      { slug: 's/appel', title: ' ', head: '---\n# commentaire\n---\nnotes' },
      { slug: 'journal/2026-10-05', title: null, head: '' },
    ]);
    expect([...titles]).toStrictEqual([
      ['p/berenice', 'Bérénice Castelnau'],
      ['e/devis', 'Envoyer le devis'],
      ['s/appel', 'appel'],
      ['journal/2026-10-05', '2026-10-05'],
    ]);
  });
});

describe('listPathsInTexts', () => {
  it('lists once each page linked from a text, however deep the text sits', () => {
    expect(
      listPathsInTexts({
        title: 'Voir [[a]]',
        days: [{ advice: 'Avec [[b|elle]] et [[a]]' }, { advice: null, score: 3 }],
      }),
    ).toStrictEqual(['a', 'b']);
  });

  it('never joins two texts into one link', () => {
    expect(listPathsInTexts(['coupé [[a', 'Voir [[b]]'])).toStrictEqual(['b']);
  });
});

const TITLES = new Map([
  ['a', 'Point avec [[b]] et [[absent]]'],
  ['b', 'Bérénice'],
  ['c', 'Avec [[b]]'],
]);

describe('the pages named inside titles', () => {
  it('are each listed once', () => {
    expect(listPathsInTitles(TITLES)).toStrictEqual(['b', 'absent']);
  });

  it('come with the titles a text needs, and nothing else does', () => {
    expect(selectPageTitles(TITLES, ['a', 'inconnu'])).toStrictEqual({
      a: 'Point avec [[b]] et [[absent]]',
      b: 'Bérénice',
    });
    expect(selectPageTitles(TITLES, ['b'])).toStrictEqual({ b: 'Bérénice' });
  });
});
