import { describe, expect, it } from 'vitest';
import { initialsAvatar } from './initials.utils';

// @FollowsBlueprint test-pure-unit
describe('initialsAvatar', () => {
  it('takes the first two letters of a single-word name', () => {
    expect(initialsAvatar('Hugo').initials).toBe('HU');
  });

  it('takes first letters of first and last word for multi-word names', () => {
    expect(initialsAvatar('Hugo Le Borso').initials).toBe('HB');
  });

  it('handles two-word names', () => {
    expect(initialsAvatar('Marie Dupont').initials).toBe('MD');
  });

  it('preserves diacritics in initials', () => {
    expect(initialsAvatar('Éloïse Aïn').initials).toBe('ÉA');
  });

  it('collapses multiple whitespace', () => {
    expect(initialsAvatar('  Marie   Curie  ').initials).toBe('MC');
  });

  it('ignores the padding around a single-word name', () => {
    expect(initialsAvatar('  Hugo  ').initials).toBe('HU');
  });

  it('falls back to "??" for empty / whitespace-only input', () => {
    expect(initialsAvatar('').initials).toBe('??');
    expect(initialsAvatar('   ').initials).toBe('??');
  });

  it('pins the colour each exemplar name hashes to, the hue being the only visible output of the djb2 hash and so the only reading that catches the hash itself changing', () => {
    expect(initialsAvatar('Hugo').backgroundColor).toBe('oklch(0.72 0.14 224)');
    expect(initialsAvatar('Marie Curie').backgroundColor).toBe('oklch(0.72 0.14 127)');
    expect(initialsAvatar('Éloïse Aïn').backgroundColor).toBe('oklch(0.72 0.14 102)');
    expect(initialsAvatar('').backgroundColor).toBe('oklch(0.72 0.14 341)');
  });

  it('is deterministic: same name produces same colour', () => {
    expect(initialsAvatar('Hugo').backgroundColor).toBe(initialsAvatar('Hugo').backgroundColor);
  });

  it('produces different colours for different names (collision is acceptable but exemplar inputs differ)', () => {
    const first = initialsAvatar('Hugo').backgroundColor;
    const second = initialsAvatar('Marie').backgroundColor;
    expect(first).not.toBe(second);
  });

  it('returns an OKLCH-formatted colour string', () => {
    const { backgroundColor } = initialsAvatar('Lucas');
    expect(backgroundColor).toMatch(/^oklch\([0-9.]+ [0-9.]+ [0-9]+(\.[0-9]+)?\)$/);
  });

  it('keeps the hue within [0, 360)', () => {
    const inputs = ['', 'a', 'longer name with several words', 'éàü', '!@#$%^&*()'];
    for (const input of inputs) {
      const match = /oklch\([0-9.]+ [0-9.]+ ([0-9.]+)\)/.exec(
        initialsAvatar(input).backgroundColor,
      );
      expect(match).not.toBeNull();
      const hue = Number.parseFloat(match?.[1] ?? '');
      expect(hue).toBeGreaterThanOrEqual(0);
      expect(hue).toBeLessThan(360);
    }
  });

  it.each([
    ['⚽🏃', '⚽'],
    ['🏃 du ⚽', '🏃'],
    ['A🏃', 'A🏃'],
    ['1️⃣2️⃣', '1️⃣'],
    ['1\u20E32\u20E3', '1\u20E3'],
    ['1️⃣ Roux', '1️⃣R'],
    ['12', '12'],
    ['👨‍👩‍👧‍👦 Roux', '👨‍👩‍👧‍👦R'],
    ['Roux 🇫🇷', 'R🇫🇷'],
    ['🇫🇷🇮🇹', '🇫🇷'],
    ['e\u0301lodie', 'E\u0301L'],
  ])('takes whole characters, as a person sees them, from %s', (name, initials) => {
    expect(initialsAvatar(name).initials).toBe(initials);
  });

  it('uppercases initials regardless of input casing', () => {
    expect(initialsAvatar('marie curie').initials).toBe('MC');
    expect(initialsAvatar('hugo').initials).toBe('HU');
  });
});
