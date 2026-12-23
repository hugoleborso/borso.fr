import { describe, expect, it } from 'vitest';
import {
  isFullScreenToggleShown,
  isOpenedFromThePage,
  isStageFullScreen,
  OPENED_FROM_THE_PAGE,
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

describe('isFullScreenToggleShown', () => {
  it.each([
    [false, false, true],
    [true, false, false],
    [true, true, true],
  ])('with a failed stage %s and a full screen %s, answers %s', (isFailed, isFull, isShown) => {
    expect(isFullScreenToggleShown(isFailed, isFull)).toBe(isShown);
  });
});
