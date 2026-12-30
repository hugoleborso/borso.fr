import { describe, expect, it } from 'vitest';
import {
  describeBrainSearch,
  isSearchableQuery,
  normaliseSearchQuery,
  selectExcerptText,
} from './brain-search.core';

describe('the search query', () => {
  it('is trimmed', () => {
    expect(normaliseSearchQuery('  séville ')).toBe('séville');
  });

  it('needs two characters once trimmed', () => {
    expect(isSearchableQuery(' ab ')).toBe(true);
    expect(isSearchableQuery(' a ')).toBe(false);
  });
});

describe('describeBrainSearch', () => {
  const FOUND = ['Séville'];

  it('shows nothing of a search for a text too short', () => {
    expect(describeBrainSearch(false, { data: FOUND, isPending: true, isError: true })).toEqual({
      isFailureShown: false,
      isLoading: false,
      hits: null,
    });
  });

  it('waits, then shows what was found', () => {
    const waiting = { data: undefined, isPending: true, isError: false };
    expect(describeBrainSearch(true, waiting)).toEqual({
      isFailureShown: false,
      isLoading: true,
      hits: null,
    });
    expect(describeBrainSearch(true, { data: FOUND, isPending: false, isError: false })).toEqual({
      isFailureShown: false,
      isLoading: false,
      hits: FOUND,
    });
  });

  it('keeps what was found beside the failure of a later read', () => {
    expect(describeBrainSearch(true, { data: FOUND, isPending: false, isError: true })).toEqual({
      isFailureShown: true,
      isLoading: false,
      hits: FOUND,
    });
  });
});

const PERSON = 'Bérénice Castelnau';

describe('selectExcerptText', () => {
  it('says nothing when the excerpt repeats its title, whatever its case, accents or marks', () => {
    expect(selectExcerptText('# Revue Atlas', 'Revue Atlas', undefined)).toBeNull();
    expect(selectExcerptText('**revue** atlas', 'La Revue Àtlas', undefined)).toBeNull();
    expect(
      selectExcerptText(
        '# Point avec [[a/alice-martin]]',
        'Point avec [[a/alice-martin]]',
        undefined,
      ),
    ).toBeNull();
    expect(selectExcerptText('', PERSON, undefined)).toBeNull();
    expect(selectExcerptText('…', PERSON, undefined)).toBeNull();
  });

  it('leaves the title out of the start, whole or cut, before a heading or a sentence', () => {
    expect(
      selectExcerptText(
        '# Bérénice Castelnau\n## En bref\nResponsable des achats…',
        PERSON,
        undefined,
      ),
    ).toBe('En bref · Responsable des achats…');
    expect(selectExcerptText('…nice Castelnau\nResponsable des achats', PERSON, undefined)).toBe(
      'Responsable des achats',
    );
    expect(selectExcerptText('# Bérénice Cast…', PERSON, undefined)).toBeNull();
    expect(selectExcerptText('…Castelnau …', PERSON, undefined)).toBeNull();
  });

  it('keeps a line that says more than the title, and the title further down', () => {
    expect(selectExcerptText('# Envoyer le devis à Acme', 'Envoyer le devis', undefined)).toBe(
      'Envoyer le devis à Acme',
    );
    expect(selectExcerptText('Voir\nRevue Atlas', 'Revue Atlas', undefined)).toBe(
      'Voir Revue Atlas',
    );
  });

  it('separates a heading from the text around it, as it separates list items', () => {
    expect(
      selectExcerptText(
        '- résumé réécrit.\n## Faits\n### Relations\nUn mot\nde plus',
        'Alice',
        undefined,
      ),
    ).toBe('résumé réécrit. · Faits · Relations · Un mot de plus');
    expect(selectExcerptText('Deux points\n- un\n+ deux\n* trois\nsuite', 'Alice', undefined)).toBe(
      'Deux points · un · deux · trois suite',
    );
    expect(selectExcerptText('Il dit\n> cité', 'Alice', undefined)).toBe('Il dit cité');
    expect(selectExcerptText('…## Suivi du devis', 'Alice', undefined)).toBe('…Suivi du devis');
    expect(selectExcerptText('…  - un point ', 'Alice', undefined)).toBe('…un point');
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
    expect(selectExcerptText('Le lot n#3 de mi-mars - Acme', 'Alice', undefined)).toBe(
      'Le lot n#3 de mi-mars - Acme',
    );
  });

  it('does not open on the punctuation of a sentence cut before it', () => {
    expect(selectExcerptText('…. Avec Alice et Acme.', 'Revue', undefined)).toBe(
      '…Avec Alice et Acme.',
    );
  });
});
