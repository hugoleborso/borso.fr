import { describe, expect, it } from 'vitest';
import {
  isFullScreenToggleShown,
  isOpenedFromThePage,
  isPickVisit,
  isSheetOverStage,
  isStageFullScreen,
  OPENED_BY_PICKING,
  OPENED_FROM_THE_PAGE,
  selectPickMove,
  selectStageSearch,
} from './stage-full-screen.core';

describe('isStageFullScreen', () => {
  it.each([
    ['stage=full', true],
    ['stage=small', false],
    ['', false],
  ])('reads "%s" as %s', (search, isFullScreen) => {
    expect(isStageFullScreen(new URLSearchParams(search))).toBe(isFullScreen);
  });
});

describe('selectStageSearch', () => {
  it.each([
    ['view=details', true, 'view=details&stage=full'],
    ['view=details&stage=full', false, 'view=details'],
    ['stage=full', true, 'stage=full'],
    ['', false, ''],
  ])('turns "%s" into the address of a stage whose full screen is %s', (search, isFull, next) => {
    expect(selectStageSearch(new URLSearchParams(search), isFull)).toBe(next);
  });
});

describe('isOpenedFromThePage', () => {
  it('knows the entry the page added', () => {
    expect(isOpenedFromThePage(OPENED_FROM_THE_PAGE)).toBe(true);
  });

  it.each([[null], [undefined], ['isOpenedFromThePage'], [{}]])(
    'says no for an address opened alone, with the state %s',
    (entryState) => {
      expect(isOpenedFromThePage(entryState)).toBe(false);
    },
  );
});

describe('isPickVisit', () => {
  const fullScreen = new URLSearchParams('stage=full');

  it('knows the full screen a pick opened, which the page added too', () => {
    expect(isPickVisit(fullScreen, OPENED_BY_PICKING)).toBe(true);
    expect(isOpenedFromThePage(OPENED_BY_PICKING)).toBe(true);
    expect(isPickVisit(fullScreen, OPENED_FROM_THE_PAGE)).toBe(false);
    expect(isPickVisit(new URLSearchParams(), OPENED_BY_PICKING)).toBe(false);
  });
});

describe('isSheetOverStage', () => {
  it('holds for a sheet opened from a stage in full screen', () => {
    expect(isSheetOverStage(true, true)).toBe(true);
    expect(isSheetOverStage(true, false)).toBe(false);
    expect(isSheetOverStage(false, true)).toBe(false);
  });
});

describe('selectPickMove', () => {
  const page = { isPickVisit: false, isFullScreen: false, isCardOnlyFullScreen: false };

  it.each([
    ['shows the card on a wide page', page, 'choose'],
    ['opens the full screen from a phone', { ...page, isCardOnlyFullScreen: true }, 'enter'],
    [
      'stays in a full screen its icon opened',
      { ...page, isFullScreen: true, isCardOnlyFullScreen: true },
      'choose',
    ],
    [
      'walks on in a full screen a pick opened',
      { isPickVisit: true, isFullScreen: true, isCardOnlyFullScreen: true },
      'visit',
    ],
  ] as const)('%s', (_name, place, move) => {
    expect(selectPickMove(place)).toBe(move);
  });
});

describe('isFullScreenToggleShown', () => {
  it.each([
    [false, false, true],
    [true, false, false],
    [true, true, true],
  ])('with a failed stage %s and a full screen %s, answers %s', (isFailed, isFull, isShown) => {
    expect(isFullScreenToggleShown(isFailed, isFull)).toBe(isShown);
  });
});
