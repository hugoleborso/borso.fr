import { describe, expect, it } from 'vitest';
import { formatLocalizedMove, formatLocalizedMoves } from './localized-notation.utils';

describe('formatLocalizedMove', () => {
  it.each([
    ['Kf1', 'Rf1'],
    ['Qxd5+', 'Dxd5+'],
    ['Rad1', 'Tad1'],
    ['Bb5', 'Fb5'],
    ['N1f3', 'C1f3'],
    ['e8=Q#', 'e8=D#'],
    ['bxc3', 'bxc3'],
    ['O-O-O', 'O-O-O'],
  ])('writes %s as %s in French', (english, french) => {
    expect(formatLocalizedMove(english)).toEqual({ en: english, fr: french });
  });
});

describe('formatLocalizedMoves', () => {
  it('numbers the moves from the start of the game', () => {
    expect(formatLocalizedMoves(['e4', 'e5', 'Nf3'], 0)).toEqual({
      en: '1.\u00a0e4 e5 2.\u00a0Nf3',
      fr: '1.\u00a0e4 e5 2.\u00a0Cf3',
    });
  });

  it('marks a first move that belongs to Black', () => {
    expect(formatLocalizedMoves(['Nc6', 'Bb5', 'a6'], 3)).toEqual({
      en: '2...\u00a0Nc6 3.\u00a0Bb5 a6',
      fr: '2...\u00a0Cc6 3.\u00a0Fb5 a6',
    });
  });
});
