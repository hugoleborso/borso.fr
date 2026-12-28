import { describe, expect, it } from 'vitest';
import {
  computeShare,
  isHidden,
  isInlineDisplay,
  isLargeText,
  isMoved,
  isOverflowMeant,
  isRowDisplay,
  joinSpans,
  shrink,
} from './fitted-text.core';

describe('the display of a box', () => {
  it.each([
    ['inline', true, false],
    ['contents', true, false],
    ['inline-block', false, false],
    ['inline-flex', false, true],
    ['grid', false, true],
    ['block', false, false],
  ])('reads %s', (display, isInline, isRow) => {
    expect(isInlineDisplay(display)).toBe(isInline);
    expect(isRowDisplay(display)).toBe(isRow);
  });
});

describe('isOverflowMeant', () => {
  it.each([
    ['auto', 'clip', true],
    ['scroll', 'clip', true],
    ['hidden', 'ellipsis', true],
    ['hidden', 'clip', false],
    ['visible', 'clip', false],
  ])('reads %s and %s', (overflowX, textOverflow, isMeant) => {
    expect(isOverflowMeant(overflowX, textOverflow)).toBe(isMeant);
  });
});

describe('isMoved', () => {
  it('sees any move', () => {
    expect(isMoved(['none', 'none', 'none'])).toBe(false);
    expect(isMoved(['none', '10px', 'none'])).toBe(true);
  });
});

describe('isLargeText', () => {
  it.each([
    [['10/10'], '17px', true],
    [[' ', 'a'], '36px', true],
    [['10/10'], '16.9px', false],
    [[' \n'], '36px', false],
    [[], '36px', false],
  ])('reads %j at %s', (texts, fontSize, isLarge) => {
    expect(isLargeText(texts, fontSize)).toBe(isLarge);
  });
});

describe('computeShare', () => {
  it.each([
    ['a text inside', { left: 0, right: 80 }, [{ left: 0, right: 88 }], 1],
    ['half a pixel outside', { left: 0, right: 88.5 }, [{ left: 0, right: 88 }], 1],
    ['a box hidden for the eye', { left: 0, right: 80 }, [{ left: 0, right: 1 }], 1],
    ['a text past the right', { left: 0, right: 100 }, [{ left: 0, right: 80 }], 0.8],
    ['a centred text', { left: 10, right: 110 }, [{ left: 20, right: 100 }], 0.8],
    [
      'the tightest of two boxes',
      { left: 0, right: 100 },
      [
        { left: 0, right: 100 },
        { left: 0, right: 60 },
      ],
      0.6,
    ],
  ])('gives the share that fits for %s', (_case, ink, boxes, share) => {
    expect(computeShare(ink, boxes)).toBeCloseTo(share, 10);
  });
});

describe('joinSpans', () => {
  it('spans what is drawn, and skips a text that takes no place', () => {
    const spans = [
      { left: 20, right: 40 },
      { left: 0, right: 0 },
      { left: 10, right: 30 },
    ];
    expect(joinSpans(spans)).toEqual({ left: 10, right: 40 });
  });

  it('gives nothing to shrink when nothing is drawn', () => {
    expect(computeShare(joinSpans([]), [{ left: 0, right: 80 }])).toBe(1);
  });

  it('takes one pixel for hidden', () => {
    expect(isHidden({ left: 5, right: 6 })).toBe(true);
    expect(isHidden({ left: 5, right: 6.1 })).toBe(false);
  });
});

describe('shrink', () => {
  it('rounds down, so the text never passes its box by a hair', () => {
    expect(shrink('36px', 1, 0.8739)).toEqual({ share: 0.8739, fontSize: '31.46px' });
  });

  it('counts from the first size on a second pass', () => {
    expect(shrink('18px', 0.75, 0.8)).toEqual({
      share: expect.closeTo(0.6, 10),
      fontSize: '14.4px',
    });
  });

  it('stops at half of the size', () => {
    expect(shrink('36px', 1, 0.1)).toEqual({ share: 0.5, fontSize: '18px' });
  });
});
