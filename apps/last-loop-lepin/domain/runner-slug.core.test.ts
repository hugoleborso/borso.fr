import { describe, expect, it } from 'vitest';
import { buildRunnerSlug } from './runner-slug.core';

// @FollowsBlueprint test-pure-unit
describe('buildRunnerSlug', () => {
  it.each([
    ['Hugo Le Borso', 'hugo-le-borso'],
    ['  Éloïse   Le Bôrso!  ', 'eloise-le-borso'],
    ["Marie-Hélène d'Aurillac", 'marie-helene-d-aurillac'],
    ['  ---Bob---  ', 'bob'],
    ['Al', 'al'],
    ['Équipe 12', 'equipe-12'],
  ])('writes %s in lower case, without accents, one dash between words', (name, slug) => {
    expect(buildRunnerSlug(name, 1)).toBe(slug);
  });

  it.each(['⚽🏃', '   ', '李小龙', '李 A'])(
    'falls back to a plain word for %s, which keeps fewer than two slug characters',
    (name) => {
      expect(buildRunnerSlug(name, 1)).toBe('runner');
      expect(buildRunnerSlug(name, 3)).toBe('runner-3');
    },
  );

  it('adds a counter from the second runner of a name', () => {
    expect(buildRunnerSlug('Camille Roux', 2)).toBe('camille-roux-2');
  });

  it('holds 64 characters at most, counter included', () => {
    expect(buildRunnerSlug('W'.repeat(64), 1)).toBe('w'.repeat(64));
    expect(buildRunnerSlug('W'.repeat(120), 1)).toBe('w'.repeat(64));
    expect(buildRunnerSlug('W'.repeat(120), 2)).toBe(`${'w'.repeat(62)}-2`);
    expect(buildRunnerSlug('W'.repeat(120), 10)).toBe(`${'w'.repeat(61)}-10`);
  });

  it('leaves no dash where a long name is cut', () => {
    expect(buildRunnerSlug(`${'w'.repeat(63)} abc`, 1)).toBe('w'.repeat(63));
    expect(buildRunnerSlug(`${'w'.repeat(61)} abc`, 2)).toBe(`${'w'.repeat(61)}-2`);
  });
});
