import { describe, expect, it } from 'vitest';
import { buildPseudoKey, isPseudoAllowed, normalizePseudo } from './pseudo.core';

// @FollowsBlueprint test-pure-unit
describe('normalizePseudo', () => {
  it('keeps the case a member typed and drops the spaces nobody can see', () => {
    expect(normalizePseudo('  Chef \u00a0  Atelier ')).toBe('Chef Atelier');
  });

  it('writes an accent typed as two characters the way a keyboard types it', () => {
    expect(normalizePseudo('E\u0301lise')).toBe('\u00c9lise');
  });
});

describe('buildPseudoKey', () => {
  it('gives one key to a pseudo whatever its case, its spaces and its Unicode form', () => {
    expect(buildPseudoKey(' E\u0301LISE  Test')).toBe('\u00e9lise test');
  });

  it('keeps two pseudos that differ by an accent apart', () => {
    expect(buildPseudoKey('Élise')).not.toBe(buildPseudoKey('Elise'));
  });
});

describe('isPseudoAllowed', () => {
  it.each(['Jo', 'Chef Atelier', 'Élise-Anne', 'papa_poule.42', '1234', 'x'.repeat(24)])(
    'accepts %s',
    (pseudo) => {
      expect(isPseudoAllowed(pseudo)).toBe(true);
    },
  );

  it.each([
    ['one character', 'J'],
    ['25 characters', 'x'.repeat(25)],
    ['a character outside the list first', '@papa'],
    ['a character outside the list last', 'papa!'],
    ['a letter of another alphabet that looks the same', 'p\u0430pa'],
    ['punctuation alone', '...'],
  ])('refuses %s', (_reason, pseudo) => {
    expect(isPseudoAllowed(pseudo)).toBe(false);
  });
});
