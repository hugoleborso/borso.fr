import { describe, expect, it } from 'vitest';
import {
  listScreenPlacementBreaches,
  isFieldOffScreen,
  isTabBarOffLayoutBottom,
  layoutSpanOf,
  MINIMUM_VISIBLE_FIELD_PX,
  PINNED_EDGE_TOLERANCE_PX,
  visibleSpanOf,
} from './screen-placement.core';

const LAYOUT_HEIGHT = 800;
const ABOVE_KEYBOARD = { top: 0, bottom: 500 };
const TAB_BAR_HEIGHT = 56;

describe('visibleSpanOf', () => {
  it('places the visible screen at its offset in the layout viewport', () => {
    expect(visibleSpanOf({ offsetTop: 120, height: 500 }, 800)).toEqual({ top: 120, bottom: 620 });
  });

  it.each([
    ['above its top', -64, 0],
    ['below its bottom', 38, 36],
  ])('holds the visible screen inside a page bouncing %s', (_edge, offsetTop, top) => {
    expect(visibleSpanOf({ offsetTop, height: 764 }, 800)).toEqual({ top, bottom: top + 764 });
  });

  it('keeps a visible screen taller than the layout viewport', () => {
    expect(visibleSpanOf({ offsetTop: 0, height: 800 }, 500)).toEqual({ top: 0, bottom: 800 });
  });

  it.each([0, -136])('refuses a visible height of %i', (height) => {
    expect(visibleSpanOf({ offsetTop: 186, height }, 802)).toBeNull();
  });
});

describe('layoutSpanOf', () => {
  const box = { top: 373, bottom: 430 };

  it('adds the offset back where boxes are measured from the visible screen, as on iOS', () => {
    const iphone = { offsetTop: 79, pageTop: 340, documentTop: -340 };

    expect(layoutSpanOf(box, iphone)).toEqual({ top: 452, bottom: 509 });
  });

  it('keeps a box already measured from the layout viewport, as in Chromium', () => {
    const android = { offsetTop: 79, pageTop: 340, documentTop: -261 };

    expect(layoutSpanOf(box, android)).toEqual(box);
  });
});

describe('isTabBarOffLayoutBottom', () => {
  it('accepts a tab bar resting on the bottom of the layout viewport', () => {
    expect(isTabBarOffLayoutBottom({ top: 744, bottom: 800 }, LAYOUT_HEIGHT)).toBe(false);
  });

  it.each([-PINNED_EDGE_TOLERANCE_PX, PINNED_EDGE_TOLERANCE_PX])(
    'accepts a tab bar %i px off, within the tolerance',
    (shift) => {
      const bottom = LAYOUT_HEIGHT + shift;

      expect(isTabBarOffLayoutBottom({ top: bottom - TAB_BAR_HEIGHT, bottom }, LAYOUT_HEIGHT)).toBe(
        false,
      );
    },
  );

  it.each([-PINNED_EDGE_TOLERANCE_PX - 1, PINNED_EDGE_TOLERANCE_PX + 1])(
    'flags a tab bar %i px off, past the tolerance',
    (shift) => {
      const bottom = LAYOUT_HEIGHT + shift;

      expect(isTabBarOffLayoutBottom({ top: bottom - TAB_BAR_HEIGHT, bottom }, LAYOUT_HEIGHT)).toBe(
        true,
      );
    },
  );

  it('ignores a tab bar that is hidden', () => {
    expect(isTabBarOffLayoutBottom({ top: 0, bottom: 0 }, LAYOUT_HEIGHT)).toBe(false);
  });
});

describe('isFieldOffScreen', () => {
  it('accepts a field fully above the keyboard', () => {
    expect(isFieldOffScreen({ top: 300, bottom: 340 }, ABOVE_KEYBOARD)).toBe(false);
  });

  it('accepts a field taller than the visible screen', () => {
    expect(isFieldOffScreen({ top: -200, bottom: 900 }, ABOVE_KEYBOARD)).toBe(false);
  });

  it('accepts a field showing exactly the minimum height', () => {
    const top = ABOVE_KEYBOARD.bottom - MINIMUM_VISIBLE_FIELD_PX;

    expect(isFieldOffScreen({ top, bottom: top + 40 }, ABOVE_KEYBOARD)).toBe(false);
  });

  it('accepts a field shorter than the minimum height that shows entirely', () => {
    expect(isFieldOffScreen({ top: 300, bottom: 314 }, ABOVE_KEYBOARD)).toBe(false);
  });

  it('flags a field showing less than the minimum height', () => {
    const top = ABOVE_KEYBOARD.bottom - MINIMUM_VISIBLE_FIELD_PX + 1;

    expect(isFieldOffScreen({ top, bottom: top + 40 }, ABOVE_KEYBOARD)).toBe(true);
  });

  it('flags a field under the keyboard', () => {
    expect(isFieldOffScreen({ top: 620, bottom: 660 }, ABOVE_KEYBOARD)).toBe(true);
  });

  it('flags a field scrolled above the visible screen', () => {
    expect(isFieldOffScreen({ top: 40, bottom: 80 }, { top: 300, bottom: 800 })).toBe(true);
  });

  it('ignores a field that is not rendered', () => {
    expect(isFieldOffScreen({ top: 0, bottom: 0 }, { top: 300, bottom: 800 })).toBe(false);
  });
});

describe('listScreenPlacementBreaches', () => {
  const liftedBar = { top: 373, bottom: 430 };
  const placedBar = { top: 744, bottom: 800 };
  const hiddenField = { top: 620, bottom: 660 };
  const screen = { visible: ABOVE_KEYBOARD, layoutHeight: LAYOUT_HEIGHT };

  it('finds nothing when neither element is on the page', () => {
    expect(listScreenPlacementBreaches({ tabBar: null, focusedField: null }, screen)).toEqual([]);
  });

  it('finds nothing when the bar is at the layout bottom and the field is visible', () => {
    const placed = { tabBar: placedBar, focusedField: { top: 300, bottom: 340 } };

    expect(listScreenPlacementBreaches(placed, screen)).toEqual([]);
  });

  it('finds both breaches, the tab bar first', () => {
    const placed = { tabBar: liftedBar, focusedField: hiddenField };

    expect(listScreenPlacementBreaches(placed, screen)).toEqual([
      { breach: 'tab-bar-off-layout-bottom', element: liftedBar },
      { breach: 'focused-field-off-screen', element: hiddenField },
    ]);
  });

  it('judges the tab bar alone when the browser gives no possible visible area', () => {
    const placed = { tabBar: liftedBar, focusedField: hiddenField };

    expect(
      listScreenPlacementBreaches(placed, { visible: null, layoutHeight: LAYOUT_HEIGHT }),
    ).toEqual([{ breach: 'tab-bar-off-layout-bottom', element: liftedBar }]);
  });
});
