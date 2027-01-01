import { describe, expect, it } from 'vitest';
import { isAskingScreenShown } from './shown-screen.core';

const SHEET = { isConnected: true };
const CLOSED = { isConnected: false };
const PAGE = { asker: 'page', pathname: '/songs', sheet: null } as const;
const FROM_SHEET = { asker: 'sheet', pathname: '/songs', sheet: SHEET } as const;
const NOW = { pathname: '/songs', topSheet: null, isTypedIn: false };

// @FollowsBlueprint test-pure-unit
describe('isAskingScreenShown', () => {
  it.each([
    ['the page it asked from', PAGE, NOW, true],
    ['another page', PAGE, { ...NOW, pathname: '/' }, false],
    ['a form typed in since', PAGE, { ...NOW, isTypedIn: true }, false],
    ['a sheet opened since over the page', PAGE, { ...NOW, topSheet: SHEET }, false],
    [
      'the sheet already over the page',
      { ...PAGE, sheet: SHEET },
      { ...NOW, topSheet: SHEET },
      true,
    ],
    [
      'another sheet over the one the page was under',
      { ...PAGE, sheet: SHEET },
      { ...NOW, topSheet: CLOSED },
      false,
    ],
    ['the page, once the sheet over it is closed', { ...PAGE, sheet: SHEET }, NOW, true],
    ['no sheet, for a sheet never found', { ...FROM_SHEET, sheet: null }, NOW, true],
    [
      'another sheet, for one never found',
      { ...FROM_SHEET, sheet: null },
      { ...NOW, topSheet: SHEET },
      false,
    ],
    ['the sheet it asked from, under another', FROM_SHEET, { ...NOW, topSheet: CLOSED }, true],
    ['no more the sheet it asked from', { ...FROM_SHEET, sheet: CLOSED }, NOW, false],
  ])('judges %s', (_what, asking, now, isShown) => {
    expect(isAskingScreenShown(asking, now)).toBe(isShown);
  });
});
