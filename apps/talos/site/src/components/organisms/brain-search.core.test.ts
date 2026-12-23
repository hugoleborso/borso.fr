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

describe('selectExcerptText', () => {
  it('says nothing when the excerpt repeats its title, whatever its case, accents or marks', () => {
    expect(selectExcerptText('# Revue Atlas', 'Revue Atlas')).toBeNull();
    expect(selectExcerptText('**revue** atlas', 'La Revue Àtlas')).toBeNull();
    expect(
      selectExcerptText('# Point avec [[a/alice-martin]]', 'Point avec [[a/alice-martin]]'),
    ).toBeNull();
  });

  it('keeps an excerpt that says more than its title', () => {
    expect(selectExcerptText('# Envoyer le devis à Acme', 'Envoyer le devis')).toBe(
      'Envoyer le devis à Acme',
    );
  });

  it('reads without a Markdown mark, a link by the name of its page', () => {
    expect(
      selectExcerptText(
        '## Relations - travaille_chez → [[second-brain/organisations/acme]] - **chef** `ici`',
        'Alice',
      ),
    ).toBe('Relations · travaille_chez → Acme · chef ici');
    expect(selectExcerptText('- un point ### Suite', 'Alice')).toBe('un point Suite');
    expect(selectExcerptText('…## Suivi du devis', 'Alice')).toBe('…Suivi du devis');
    expect(selectExcerptText('> cité', 'Alice')).toBe('cité');
    expect(selectExcerptText('…- un point ', 'Alice')).toBe('…un point');
  });

  it('keeps a number sign and a dash inside a word', () => {
    expect(selectExcerptText('Le lot n#3 de mi-mars', 'Alice')).toBe('Le lot n#3 de mi-mars');
  });

  it('mends a link the search cut at the start, and drops one it cut at the end', () => {
    expect(selectExcerptText('…personnes/alice-martin]] confirme la date', 'Acme')).toBe(
      '…Alice Martin confirme la date',
    );
    expect(selectExcerptText('Voir avec [[second-brain/personnes/ali…', 'Acme')).toBe(
      'Voir avec …',
    );
    expect(selectExcerptText('Voir avec [[second-brain/personnes/alice]…', 'Acme')).toBe(
      'Voir avec …',
    );
  });

  it('does not open on the punctuation of a sentence cut before it', () => {
    expect(selectExcerptText('…. Avec Alice et Acme.', 'Revue')).toBe('…Avec Alice et Acme.');
  });
});
