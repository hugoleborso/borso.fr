import { describe, expect, it } from 'vitest';
import { isSearchableQuery, normaliseSearchQuery, selectExcerptText } from './brain-search.core';

describe('the search query', () => {
  it('is trimmed', () => {
    expect(normaliseSearchQuery('  séville ')).toBe('séville');
  });

  it('needs two characters once trimmed', () => {
    expect(isSearchableQuery(' ab ')).toBe(true);
    expect(isSearchableQuery(' a ')).toBe(false);
  });
});

const PERSON = 'Bérénice Castelnau';

describe('selectExcerptText', () => {
  it('says nothing when the excerpt repeats its title, whatever its case, accents or marks', () => {
    expect(selectExcerptText('# Revue Atlas', 'Revue Atlas')).toBeNull();
    expect(selectExcerptText('**revue** atlas', 'La Revue Àtlas')).toBeNull();
    expect(
      selectExcerptText('# Point avec [[a/alice-martin]]', 'Point avec [[a/alice-martin]]'),
    ).toBeNull();
    expect(selectExcerptText('', PERSON)).toBeNull();
    expect(selectExcerptText('…', PERSON)).toBeNull();
  });

  it('leaves the title out of the start, whole or cut, before a heading or a sentence', () => {
    expect(
      selectExcerptText('# Bérénice Castelnau\n## En bref\nResponsable des achats…', PERSON),
    ).toBe('En bref · Responsable des achats…');
    expect(selectExcerptText('…nice Castelnau\nResponsable des achats', PERSON)).toBe(
      'Responsable des achats',
    );
    expect(selectExcerptText('# Bérénice Cast…', PERSON)).toBeNull();
    expect(selectExcerptText('…Castelnau …', PERSON)).toBeNull();
  });

  it('keeps a line that says more than the title, and the title further down', () => {
    expect(selectExcerptText('# Envoyer le devis à Acme', 'Envoyer le devis')).toBe(
      'Envoyer le devis à Acme',
    );
    expect(selectExcerptText('Voir\nRevue Atlas', 'Revue Atlas')).toBe('Voir Revue Atlas');
  });

  it('separates a heading from the text around it, as it separates list items', () => {
    expect(
      selectExcerptText('- résumé réécrit.\n## Faits\n### Relations\nUn mot\nde plus', 'Alice'),
    ).toBe('résumé réécrit. · Faits · Relations · Un mot de plus');
    expect(selectExcerptText('Deux points\n- un\n+ deux\n* trois\nsuite', 'Alice')).toBe(
      'Deux points · un · deux · trois suite',
    );
    expect(selectExcerptText('Il dit\n> cité', 'Alice')).toBe('Il dit cité');
    expect(selectExcerptText('…## Suivi du devis', 'Alice')).toBe('…Suivi du devis');
    expect(selectExcerptText('…  - un point ', 'Alice')).toBe('…un point');
  });

  it('names a linked page by its title, or by its path when it does not exist', () => {
    expect(
      selectExcerptText('- travaille_chez → [[o/acme]] avec [[p/berenice]] **ici**', 'Alice', {
        'o/acme': 'ACME & Cie',
      }),
    ).toBe('travaille_chez → ACME & Cie avec Berenice ici');
    expect(
      selectExcerptText('# Avec [[p/berenice]]\nsuite', 'Avec [[p/berenice]]', {
        'p/berenice': PERSON,
      }),
    ).toBe('suite');
  });

  it('keeps a number sign and a dash inside a line', () => {
    expect(selectExcerptText('Le lot n#3 de mi-mars - Acme', 'Alice')).toBe(
      'Le lot n#3 de mi-mars - Acme',
    );
  });

  it('does not open on the punctuation of a sentence cut before it', () => {
    expect(selectExcerptText('…. Avec Alice et Acme.', 'Revue')).toBe('…Avec Alice et Acme.');
  });
});
