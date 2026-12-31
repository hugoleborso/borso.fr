import { describe, expect, it } from 'vitest';
import {
  listScreenPlacementBreaches,
  hasMemberMovedField,
  innerScrollOf,
  isFieldInSight,
  isFieldLeftByMember,
  isFieldOffScreen,
  isTabBarOffLayoutBottom,
  layoutSpanOf,
  MINIMUM_VISIBLE_FIELD_PX,
  PINNED_EDGE_TOLERANCE_PX,
  placedBarSpanOf,
  placeSeenOf,
  readFieldPlace,
  readUnzoomedLayout,
  sortBreachesByAge,
  visibleSpanOf,
} from './screen-placement.core';

const LAYOUT_HEIGHT = 800;
const LAYOUT = { height: LAYOUT_HEIGHT, zoom: 1 };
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

describe('readUnzoomedLayout', () => {
  const iphone = { clientWidth: 402, clientHeight: 714 };

  it.each([
    ['at rest', 714, 402, 714],
    ['at rest with the bars of Safari folded', 754, 402, 754],
    ['zoomed 1.75 times', 408, 230, 714],
    ['zoomed 1.75 times with the bars of Safari folded', 431, 230, 714],
    ['zoomed so little that more than the page is shown', 739, 394, 739],
  ])(
    'gives the height a fixed element keeps on an iPhone %s',
    (_state, innerHeight, width, height) => {
      const layout = readUnzoomedLayout(
        { ...iphone, innerHeight },
        { width, height: innerHeight, offsetTop: 0 },
      );

      expect(Math.abs(layout.height - height)).toBeLessThan(PINNED_EDGE_TOLERANCE_PX);
    },
  );

  it('keeps the layout while a page pulled below its top shrinks innerHeight alone', () => {
    const pulled = { ...iphone, innerHeight: 637 };

    expect(readUnzoomedLayout(pulled, { width: 402, height: 714, offsetTop: 0 }).height).toBe(714);
  });

  it('keeps the screen height when the page is laid out taller than the screen', () => {
    const page = { ...iphone, clientHeight: 900, innerHeight: 714 };

    expect(readUnzoomedLayout(page, { width: 402, height: 714, offsetTop: 0 })).toEqual({
      height: 714,
      zoom: 1,
    });
    expect(
      readUnzoomedLayout({ ...page, innerHeight: 357 }, { width: 201, height: 357, offsetTop: 0 }),
    ).toEqual({
      height: 714,
      zoom: 2,
    });
  });

  it('keeps the innerHeight a zoom does not shrink, as in Chromium', () => {
    expect(
      readUnzoomedLayout(
        { ...iphone, innerHeight: 770 },
        { width: 201, height: 385, offsetTop: 0 },
      ),
    ).toEqual({
      height: 770,
      zoom: 2,
    });
  });

  it.each([0, -5, 420])('reads no zoom from a visible width of %i', (width) => {
    expect(
      readUnzoomedLayout({ ...iphone, innerHeight: 714 }, { width, height: 714, offsetTop: 0 })
        .zoom,
    ).toBe(1);
  });

  it.each([
    ['at its top', 461, 1130, -74, 1056],
    ['further down', 446, 1075, 0, 1075],
    ['slid down', 446, 1075, 40, 1075],
  ])(
    'ends the layout with the page while two fingers hold it smaller than the screen, %s',
    (_place, width, innerHeight, offsetTop, height) => {
      const held = { width, height: innerHeight, offsetTop };

      expect(readUnzoomedLayout({ ...iphone, innerHeight }, held)).toEqual({ height, zoom: 1 });
    },
  );
});

describe('placedBarSpanOf', () => {
  const box = { top: 374, bottom: 431 };
  const slid = { offsetTop: 283, height: 431, pageTop: 401, documentTop: -401 };

  it('reads the bar on the screen when iOS slides the page, since the bar takes the slide back', () => {
    expect(placedBarSpanOf(box, slid, { height: 714, zoom: 1 })).toEqual(box);
  });

  it('reads the bar on the layout once a zoom moves the screen over it', () => {
    const zoomed = { height: 714, zoom: 1.01 };

    expect(placedBarSpanOf(box, slid, zoomed)).toEqual({ top: 657, bottom: 714 });
  });

  it('reads the bar on the layout while the page bounces past its bottom', () => {
    const bouncing = { offsetTop: 188, height: 714, pageTop: 1688, documentTop: -1688 };

    expect(placedBarSpanOf({ top: 469, bottom: 526 }, bouncing, { height: 714, zoom: 1 })).toEqual({
      top: 657,
      bottom: 714,
    });
  });
});

describe('isTabBarOffLayoutBottom', () => {
  it('accepts a tab bar resting on the bottom of the layout viewport', () => {
    expect(isTabBarOffLayoutBottom({ top: 744, bottom: 800 }, LAYOUT)).toBe(false);
  });

  it.each([-PINNED_EDGE_TOLERANCE_PX, PINNED_EDGE_TOLERANCE_PX])(
    'accepts a tab bar %i px off, within the tolerance',
    (shift) => {
      const bottom = LAYOUT_HEIGHT + shift;

      expect(isTabBarOffLayoutBottom({ top: bottom - TAB_BAR_HEIGHT, bottom }, LAYOUT)).toBe(false);
    },
  );

  it.each([-PINNED_EDGE_TOLERANCE_PX - 1, PINNED_EDGE_TOLERANCE_PX + 1])(
    'flags a tab bar %i px off, past the tolerance',
    (shift) => {
      const bottom = LAYOUT_HEIGHT + shift;

      expect(isTabBarOffLayoutBottom({ top: bottom - TAB_BAR_HEIGHT, bottom }, LAYOUT)).toBe(true);
    },
  );

  it('ignores a tab bar that is hidden', () => {
    expect(isTabBarOffLayoutBottom({ top: 0, bottom: 0 }, LAYOUT)).toBe(false);
  });

  it.each([
    [3.5, false],
    [4.5, true],
  ])(
    'judges a tab bar %d px off on a page zoomed twice, whose figures are twice as coarse',
    (shift, isOff) => {
      const bar = { top: 744, bottom: LAYOUT_HEIGHT + shift };

      expect(isTabBarOffLayoutBottom(bar, { height: LAYOUT_HEIGHT, zoom: 2 })).toBe(isOff);
    },
  );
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

describe('innerScrollOf', () => {
  it('adds what each box around the field has scrolled, and leaves the page out', () => {
    const page = { parentElement: null, scrollTop: 900 };
    const body = { parentElement: page, scrollTop: 5 };
    const list = { parentElement: body, scrollTop: 40 };

    expect(innerScrollOf({ parentElement: list, scrollTop: 7 })).toBe(45);
    expect(innerScrollOf({ parentElement: page, scrollTop: 7 })).toBe(0);
    expect(innerScrollOf(page)).toBe(0);
  });
});

describe('readFieldPlace', () => {
  it('gives one field in the layout, on the screen without its zoom, and in the document', () => {
    const origin = { offsetTop: 100, pageTop: 300, documentTop: -300 };
    const layout = { height: 714, zoom: 2 };

    expect(readFieldPlace({ top: 30, bottom: 74 }, 40, { origin, layout })).toEqual({
      onLayout: { top: 130, bottom: 174 },
      onScreen: { top: 60, bottom: 148 },
      topInDocument: 370,
      topInLayout: 170,
    });
  });
});

describe('readFieldPlace in Chromium', () => {
  it('finds the same place on the screen from a box measured on the layout', () => {
    const origin = { offsetTop: 100, pageTop: 300, documentTop: -200 };
    const layout = { height: 714, zoom: 2 };

    expect(readFieldPlace({ top: 130, bottom: 174 }, 40, { origin, layout })).toEqual({
      onLayout: { top: 130, bottom: 174 },
      onScreen: { top: 60, bottom: 148 },
      topInDocument: 370,
      topInLayout: 170,
    });
  });
});

describe('placeSeenOf', () => {
  const place = {
    onLayout: { top: 0, bottom: 44 },
    onScreen: { top: 0, bottom: 44 },
    topInDocument: 0,
    topInLayout: 0,
  };

  it('gives the place of the field seen, and none for another field', () => {
    expect(placeSeenOf('name', { field: 'name', place })).toBe(place);
    expect(placeSeenOf('password', { field: 'name', place })).toBeNull();
    expect(placeSeenOf('name', null)).toBeNull();
  });
});

describe('isFieldInSight', () => {
  const place = {
    onLayout: { top: 300, bottom: 340 },
    onScreen: { top: 900, bottom: 940 },
    topInDocument: 0,
    topInLayout: 0,
  };

  it('reads the field and the screen on the layout', () => {
    expect(isFieldInSight(place, ABOVE_KEYBOARD)).toBe(true);
    expect(isFieldInSight(place, { top: 340, bottom: 800 })).toBe(false);
  });

  it('sees no field when the browser gives no possible visible area', () => {
    expect(isFieldInSight(place, null)).toBe(false);
  });
});

describe('hasMemberMovedField', () => {
  const before = {
    onLayout: { top: 242, bottom: 286 },
    onScreen: { top: 183, bottom: 227 },
    topInDocument: 242,
    topInLayout: 242,
  };
  const SHOWN_HEIGHT = 384;

  it.each([
    ['the page scrolled under the finger', 242, -400, true],
    ['the screen slid over a field held in the layout', 600, 242, true],
    ['a move of 2 px in the page, within the tolerance', 244, -400, true],
    ['a move of 3 px in the page', 245, -400, false],
    ['a move of 3 px up in the page', 239, -400, false],
    ['a page laid out again', 700, 700, false],
  ])('judges %s', (_move, topInDocument, topInLayout, isMoved) => {
    const now = { ...before, topInDocument, topInLayout };

    expect(hasMemberMovedField(before, now, SHOWN_HEIGHT)).toBe(isMoved);
  });

  it('blames the keyboard once it covers the place where the field was', () => {
    expect(hasMemberMovedField(before, before, 199)).toBe(true);
    expect(hasMemberMovedField(before, before, 198)).toBe(false);
  });
});

describe('isFieldLeftByMember', () => {
  const before = {
    onLayout: { top: 242, bottom: 286 },
    onScreen: { top: 183, bottom: 227 },
    topInDocument: 242,
    topInLayout: 242,
  };
  const now = { ...before, onLayout: { top: 190, bottom: 234 }, topInLayout: 190 };
  const scrolled = { visible: { top: 330, bottom: 714 }, shownHeight: 384 };

  it('says so of a field seen before the move and out of sight after it', () => {
    expect(isFieldLeftByMember({ before, now }, scrolled)).toBe(true);
  });

  it('never says so of a field nobody saw before the move', () => {
    expect(isFieldLeftByMember({ before: null, now }, scrolled)).toBe(false);
  });

  it('never says so once no field is typed in', () => {
    expect(isFieldLeftByMember({ before, now: null }, scrolled)).toBe(false);
  });

  it('never says so of a field still in sight', () => {
    const screen = { visible: { top: 59, bottom: 443 }, shownHeight: 384 };

    expect(isFieldLeftByMember({ before, now }, screen)).toBe(false);
  });
});

describe('listScreenPlacementBreaches', () => {
  const liftedBar = { top: 373, bottom: 430 };
  const placedBar = { top: 744, bottom: 800 };
  const hiddenField = { top: 620, bottom: 660 };
  const screen = { visible: ABOVE_KEYBOARD, layout: LAYOUT };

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

    expect(listScreenPlacementBreaches(placed, { visible: null, layout: LAYOUT })).toEqual([
      { breach: 'tab-bar-off-layout-bottom', element: liftedBar },
    ]);
  });
});

describe('sortBreachesByAge', () => {
  const bar = {
    breach: 'tab-bar-off-layout-bottom',
    element: { top: 719, bottom: 776 },
  } as const;
  const field = {
    breach: 'focused-field-off-screen',
    element: { top: 900, bottom: 944 },
  } as const;

  it('dates a new breach and believes it a second later', () => {
    const first = sortBreachesByAge([bar], new Map(), 5000);
    expect(first).toEqual({
      firstSeen: new Map([[bar.breach, 5000]]),
      lasting: [],
      isOneRecent: true,
    });

    expect(sortBreachesByAge([bar], first.firstSeen, 5999).lasting).toEqual([]);
    expect(sortBreachesByAge([bar], first.firstSeen, 6000)).toEqual({
      firstSeen: first.firstSeen,
      lasting: [bar],
      isOneRecent: false,
    });
  });

  it('gives each breach its own age, and forgets the one that ended', () => {
    const before = new Map([[bar.breach, 5000]]);

    expect(sortBreachesByAge([bar, field], before, 6000)).toEqual({
      firstSeen: new Map<string, number>([
        [bar.breach, 5000],
        [field.breach, 6000],
      ]),
      lasting: [bar],
      isOneRecent: true,
    });
    expect(sortBreachesByAge([field], before, 6000).firstSeen).toEqual(
      new Map([[field.breach, 6000]]),
    );
  });
});
