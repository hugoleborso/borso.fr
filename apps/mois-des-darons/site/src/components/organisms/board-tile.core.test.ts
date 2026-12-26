import { describe, expect, it } from 'vitest';
import { buildNumber, buildText } from '../../../../test/board-content-utils';
import { keepWordsWhole, nameTile, selectTileTone } from './board-tile.core';

// @FollowsBlueprint test-pure-unit
describe('selectTileTone', () => {
  it('sets a poster apart from a plain text and from any other component', () => {
    expect(selectTileTone(buildText({ isPoster: true }))).toBe('poster');
    expect(selectTileTone(buildText({ isPoster: false }))).toBe('paper');
    expect(selectTileTone(Object.assign(buildNumber(), { isPoster: true }))).toBe('paper');
  });
});

describe('keepWordsWhole', () => {
  it('never lets a French mark start a line alone', () => {
    expect(keepWordsWhole('Qui bosse ? Moi !')).toBe('Qui bosse\u{A0}? Moi\u{A0}!');
  });

  it('never cuts a compound word at its hyphen', () => {
    expect(keepWordsWhole('Mi-chemin - Lève-tôt')).toBe('Mi-\u{2060}chemin - Lève-\u{2060}tôt');
  });
});

describe('nameTile', () => {
  it('names a component by its title, and a text by its words', () => {
    expect(nameTile(buildNumber(), 'Points', 'Texte')).toBe('Points');
    expect(nameTile(buildText({ text: 'Qui bosse ?' }), 'Titre', 'Texte')).toBe('Qui bosse ?');
    expect(nameTile(buildText({ text: '' }), 'Titre', 'Texte')).toBe('Titre');
    expect(nameTile(buildText({ text: '' }), '', 'Texte')).toBe('Texte');
  });
});
