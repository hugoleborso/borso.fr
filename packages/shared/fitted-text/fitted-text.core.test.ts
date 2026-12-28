import { describe, expect, it } from 'vitest';
import {
  computeShare,
  countHolders,
  type Holder,
  isHidden,
  isInlineDisplay,
  isLargeText,
  isMoved,
  isPushing,
  isTilted,
  joinSpans,
  layRooms,
  shrink,
} from './fitted-text.core';

describe('isInlineDisplay', () => {
  it.each([
    ['inline', true],
    ['contents', true],
    ['inline-block', false],
    ['flex', false],
  ])('reads %s', (display, isInline) => {
    expect(isInlineDisplay(display)).toBe(isInline);
  });
});

describe('countHolders', () => {
  const shown = { overflowX: 'visible', position: 'static' };
  const list = { overflowX: 'auto', position: 'static' };
  it.each([
    ['every one that shows all', [shown, shown, shown], 3],
    ['up to the one that cuts', [shown, { ...shown, overflowX: 'hidden' }, shown], 2],
    ['up to the one that clips', [shown, { ...shown, overflowX: 'clip' }, shown], 2],
    ['up to the one placed apart', [{ ...shown, position: 'absolute' }, shown], 1],
    ['up to the one fixed', [shown, { ...shown, position: 'fixed' }, shown], 2],
    ['those inside a list', [shown, shown, list, shown], 2],
    ['those inside a frame that scrolls', [shown, { ...shown, overflowX: 'scroll' }], 1],
    ['none for a text that scrolls itself', [list, shown], 0],
    ['none out of nothing', [], 0],
  ])('counts %s', (_case, holders, count) => {
    expect(countHolders(holders)).toBe(count);
  });
});

describe('isPushing', () => {
  it.each([
    ['the block of the text', 'block', 'row', undefined, true],
    ['a row', 'flex', 'row', 'block', true],
    ['a row in a line', 'inline-flex', 'row', 'block', true],
    ['a grid', 'grid', 'row', 'block', true],
    ['a grid in a line', 'inline-grid', 'row', 'block', true],
    ['a block that holds a line', 'block', 'row', 'inline-block', true],
    ['a column', 'flex', 'column', 'block', false],
    ['a column in reverse', 'flex', 'column-reverse', 'block', false],
    ['a block that holds a block', 'block', 'row', 'block', false],
  ])('reads %s', (_case, display, flexDirection, innerDisplay, isPushed) => {
    expect(isPushing({ display, flexDirection }, innerDisplay)).toBe(isPushed);
  });
});

describe('isTilted', () => {
  it.each([
    ['none', 'none', false],
    ['matrix(1, 0, 0, 1, 10, 0)', 'none', false],
    ['matrix(0.99, -0.07, 0.07, 0.99, 0, 0)', 'none', true],
    ['none', '-4deg', true],
  ])('reads %s and %s', (transform, rotate, isTurned) => {
    expect(isTilted(transform, rotate)).toBe(isTurned);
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
    ['one pixel outside', { left: 0, right: 89 }, [{ left: 0, right: 88 }], 1],
    ['a box hidden for the eye', { left: 0, right: 80 }, [{ left: 0, right: 1 }], 1],
    [
      'a box hidden around another',
      { left: 0, right: 80 },
      [
        { left: 0, right: 40 },
        { left: 0, right: 1 },
      ],
      1,
    ],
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

const box = (left: number, right: number, pulls = ['0px', '0px'], isPlaced = true): Holder => ({
  left,
  right,
  margins: [pulls[0] ?? '', pulls[1] ?? ''],
  isInline: false,
  isMoved: !isPlaced,
});

describe('layRooms', () => {
  it('widens each box by the negative margins inside it', () => {
    expect(
      layRooms([box(8, 53, ['-2px', '-3px']), box(10, 50, ['4px', '-5px']), box(0, 60)]),
    ).toMatchObject([
      { left: 8, right: 53 },
      { left: 8, right: 53 },
      { left: -2, right: 68 },
    ]);
  });

  it('counts the margin of an inline text, never its box', () => {
    const word = { ...box(8, 20, ['-2px', '0px']), isInline: true };
    expect(layRooms([word, box(10, 50)])).toMatchObject([{ left: 8, right: 50 }]);
  });

  it('stops at a box on the move', () => {
    const rooms = layRooms([box(0, 90), box(200, 290, ['0px', '0px'], false), box(0, 100)]);
    expect(rooms).toHaveLength(2);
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
