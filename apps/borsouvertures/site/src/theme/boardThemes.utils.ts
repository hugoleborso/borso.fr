export type BoardThemeId = 'veillee' | 'lichess' | 'chesscom' | 'nord' | 'sand' | 'lake';

type BoardThemeNameKey =
  | 'looks.board-veillee'
  | 'looks.board-lake'
  | 'top-bar.board-style.theme.lichess'
  | 'top-bar.board-style.theme.chesscom'
  | 'top-bar.board-style.theme.nord'
  | 'top-bar.board-style.theme.sand';

export interface BoardTheme {
  id: BoardThemeId;
  nameKey: BoardThemeNameKey;
  light: string;
  dark: string;
  lightHighlight: string;
  darkHighlight: string;
  labelOnLight: string;
  labelOnDark: string;
  arrow: string;
}

/**
 * @Blueprint satisfies-over-assertion
 * @BlueprintName Satisfies Over Type Assertion
 * @BlueprintUsage Use for a literal table that must match a declared type while keeping its own narrower inferred type.
 * @BlueprintDescription Checks the literal against `Record<BoardThemeId, BoardTheme>` with `satisfies`, so a missing or misspelt entry fails the build while the inferred type stays the exact object rather than widening to the annotation. That is what lets `getBoardTheme` index it without a lookup returning `undefined`, and what keeps each `nameKey` its literal type so `t(theme.nameKey)` still typechecks against the catalogue. An `as Record<...>` annotation would silently accept a wrong shape and widen every field; both forms of assertion are banned here.
 */
const boardThemesById = {
  veillee: {
    id: 'veillee',
    nameKey: 'looks.board-veillee',
    light: 'var(--color-board-light)',
    dark: 'var(--color-board-dark)',
    lightHighlight: 'var(--color-board-last-light)',
    darkHighlight: 'var(--color-board-last-dark)',
    labelOnLight: 'var(--color-board-label-on-light)',
    labelOnDark: 'var(--color-board-label-on-dark)',
    arrow: 'var(--color-board-arrow)',
  },
  lichess: {
    id: 'lichess',
    nameKey: 'top-bar.board-style.theme.lichess',
    light: '#f0d9b5',
    dark: '#b58863',
    lightHighlight: '#f6f669',
    darkHighlight: '#f6f669',
    labelOnLight: '#b58863',
    labelOnDark: '#f0d9b5',
    arrow: '#a2d17c',
  },
  chesscom: {
    id: 'chesscom',
    nameKey: 'top-bar.board-style.theme.chesscom',
    light: '#d9d7c9',
    dark: '#6b8f41',
    lightHighlight: '#ffda79',
    darkHighlight: '#ffda79',
    labelOnLight: '#6b8f41',
    labelOnDark: '#d9d7c9',
    arrow: '#5bc86e',
  },
  nord: {
    id: 'nord',
    nameKey: 'top-bar.board-style.theme.nord',
    light: '#eceff4',
    dark: '#4c566a',
    lightHighlight: '#88c0d0',
    darkHighlight: '#88c0d0',
    labelOnLight: '#4c566a',
    labelOnDark: '#eceff4',
    arrow: '#81a1c1',
  },
  sand: {
    id: 'sand',
    nameKey: 'top-bar.board-style.theme.sand',
    light: '#f3e9dc',
    dark: '#c2a878',
    lightHighlight: '#ffd590',
    darkHighlight: '#ffd590',
    labelOnLight: '#c2a878',
    labelOnDark: '#f3e9dc',
    arrow: '#d49a6a',
  },
  lake: {
    id: 'lake',
    nameKey: 'looks.board-lake',
    light: '#e8eef4',
    dark: '#6f97bd',
    lightHighlight: '#ffe08a',
    darkHighlight: '#f0bf4c',
    labelOnLight: '#2f5478',
    labelOnDark: '#12263a',
    arrow: '#d9772b',
  },
} satisfies Record<BoardThemeId, BoardTheme>;

export const boardThemes: BoardTheme[] = Object.values(boardThemesById);

// @FollowsBlueprint utils-pure-module
export function getBoardTheme(id: BoardThemeId): BoardTheme {
  return boardThemesById[id];
}

export function isBoardThemeId(value: unknown): value is BoardThemeId {
  return typeof value === 'string' && Object.hasOwn(boardThemesById, value);
}
