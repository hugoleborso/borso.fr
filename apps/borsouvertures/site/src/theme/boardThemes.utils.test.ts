import { describe, expect, it } from 'vitest';
import { boardThemes, getBoardTheme, isBoardThemeId } from './boardThemes.utils';

describe('boardThemes', () => {
  it('offers the board of the look first, then the five themes', () => {
    expect(boardThemes.map((theme) => theme.id)).toEqual([
      'look',
      'lichess',
      'chesscom',
      'nord',
      'sand',
      'lake',
    ]);
  });
});

describe('getBoardTheme', () => {
  it('returns the named theme', () => {
    expect(getBoardTheme('chesscom').nameKey).toBe('top-bar.board-style.theme.chesscom');
    expect(getBoardTheme('nord').nameKey).toBe('top-bar.board-style.theme.nord');
    expect(getBoardTheme('lichess').dark).toBe('#b58863');
    expect(getBoardTheme('sand').light).toBe('#f3e9dc');
  });

  it('draws the board of the look from the tokens of the look', () => {
    expect(getBoardTheme('look')).toEqual({
      id: 'look',
      nameKey: 'looks.board',
      light: 'var(--color-board-light)',
      dark: 'var(--color-board-dark)',
      lightHighlight: 'var(--color-board-last-light)',
      darkHighlight: 'var(--color-board-last-dark)',
      labelOnLight: 'var(--color-board-label-on-light)',
      labelOnDark: 'var(--color-board-label-on-dark)',
      arrow: 'var(--color-board-arrow)',
    });
  });
});

describe('isBoardThemeId', () => {
  it('accepts every supported id', () => {
    for (const theme of boardThemes) expect(isBoardThemeId(theme.id)).toBe(true);
  });

  it('rejects unknown ids', () => {
    expect(isBoardThemeId('classic')).toBe(false);
    expect(isBoardThemeId('')).toBe(false);
    expect(isBoardThemeId('toString')).toBe(false);
    expect(isBoardThemeId(['nord'])).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
