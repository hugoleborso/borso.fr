import { describe, expect, it } from 'vitest';
import type { ScrollMeasure } from './scroll-measure.core';
import { listScrollFaults } from './scroll-verdict.core';

const FITTING: ScrollMeasure = {
  element: 'div "Songs"',
  isPage: false,
  mark: null,
  isMovedByPage: false,
  isTextField: false,
  isTextViewer: false,
  isScrollable: true,
  axis: 'down',
  contentPx: 600,
  viewPx: 600,
  listCount: 0,
  strangerCount: 0,
  listedPx: 0,
  markedPx: 0,
  screenHeightPx: 667,
};
const TALL: ScrollMeasure = { ...FITTING, contentPx: 1200 };
const PAGE: ScrollMeasure = { ...TALL, element: 'the page', isPage: true };
const LIST: ScrollMeasure = { ...TALL, mark: 'list', listCount: 1, listedPx: 1200 };

function judge(measure: ScrollMeasure): readonly string[] {
  return listScrollFaults([measure], true);
}

function judgeWithoutMarks(measure: ScrollMeasure): readonly string[] {
  return listScrollFaults([measure], false);
}

// @FollowsBlueprint test-pure-unit
describe('listScrollFaults, on the page', () => {
  it.each([
    ['fits', { ...PAGE, contentPx: 600 }],
    ['overflows by a rounded pixel', { ...PAGE, contentPx: 601 }],
    ['is locked', { ...PAGE, isScrollable: false }],
    ['moves one marked list and fits around it', { ...PAGE, markedPx: 600 }],
  ])('says nothing when it %s', (_shape, measure) => {
    expect(judge(measure)).toEqual([]);
  });

  it('reports the overflow and what one marked list explains of it', () => {
    expect(judge({ ...PAGE, markedPx: 599.4, listedPx: 1200 })).toEqual([
      'the page scrolls down: 1200 px in 600 px, 599 px of it one marked list',
    ]);
  });

  it('counts any list while marks are optional', () => {
    expect(judgeWithoutMarks({ ...PAGE, listedPx: 600 })).toEqual([]);
    expect(judgeWithoutMarks({ ...PAGE, listedPx: 10, markedPx: 600 })).toEqual([
      'the page scrolls down: 1200 px in 600 px, 10 px of it one list',
    ]);
  });
});

describe('listScrollFaults, on an element without a mark', () => {
  it.each([
    ['fits', { ...FITTING, contentPx: 601 }],
    ['cannot scroll', { ...TALL, isScrollable: false }],
  ])('says nothing when it %s', (_shape, measure) => {
    expect(judge(measure)).toEqual([]);
    expect(judgeWithoutMarks(measure)).toEqual([]);
  });

  it('reports each axis it scrolls on, whatever it holds', () => {
    expect(judge({ ...TALL, listedPx: 1200, isTextField: true, isTextViewer: true })).toEqual([
      'div "Songs" scrolls down: 1200 px in 600 px, without data-scrolls',
    ]);
    expect(judge({ ...TALL, axis: 'sideways' })).toEqual([
      'div "Songs" scrolls sideways: 1200 px in 600 px, without data-scrolls',
    ]);
  });

  it.each([
    ['a text field', { ...TALL, isTextField: true }],
    ['a text viewer', { ...TALL, isTextViewer: true }],
    ['the holder of one list', { ...TALL, listedPx: 600 }],
  ])('lets %s scroll while marks are optional', (_shape, measure) => {
    expect(judgeWithoutMarks(measure)).toEqual([]);
  });

  it('reports what no list explains while marks are optional', () => {
    expect(judgeWithoutMarks({ ...TALL, listedPx: 599.4 })).toEqual([
      'div "Songs" scrolls down: 1200 px in 600 px, 599 px of it one list',
    ]);
  });
});

describe('listScrollFaults, on a marked list', () => {
  it.each([
    ['scrolls one list', LIST],
    ['fits', { ...LIST, contentPx: 600, listedPx: 0 }],
    ['is moved by the page', { ...LIST, isMovedByPage: true, listedPx: 0 }],
    ['holds no list sideways', { ...LIST, axis: 'sideways' as const, listCount: 0 }],
    ['pins an element sideways', { ...LIST, axis: 'sideways' as const, strangerCount: 1 }],
  ])('says nothing when it %s', (_shape, measure) => {
    expect(judge(measure)).toEqual([]);
  });

  it.each([0, 2])('reports a mark that holds %i lists', (listCount) => {
    expect(judge({ ...LIST, listCount })).toEqual([
      `div "Songs" is marked list and holds ${String(listCount)} lists`,
    ]);
  });

  it('reports a mark that holds something else than its list', () => {
    expect(judge({ ...LIST, strangerCount: 3 })).toEqual([
      'div "Songs" is marked list and holds 3 elements outside its list',
    ]);
  });

  it('reports a scroll its list does not explain', () => {
    expect(judge({ ...LIST, listedPx: 99.6 })).toEqual([
      'div "Songs" scrolls down: 1200 px in 600 px, 100 px of it one list',
    ]);
  });
});

describe('listScrollFaults, on the other marks', () => {
  it('lets a long text scroll', () => {
    expect(judge({ ...TALL, mark: 'text' })).toEqual([]);
  });

  it('lets a field scroll, and nothing that is no field', () => {
    expect(judge({ ...TALL, mark: 'field', isTextField: true })).toEqual([]);
    expect(judge({ ...TALL, mark: 'field' })).toEqual([
      'div "Songs" is marked field and is no text field',
    ]);
  });

  it('lets a frame scroll under 667 px high only', () => {
    expect(judge({ ...TALL, mark: 'short-phone', screenHeightPx: 666 })).toEqual([]);
    expect(judge({ ...FITTING, mark: 'short-phone' })).toEqual([]);
    expect(judge({ ...TALL, mark: 'short-phone' })).toEqual([
      'div "Songs" is marked short-phone and does not fit down: 1200 px in 600 px',
    ]);
  });

  it('refuses a mark it does not know, once for its two axes', () => {
    const unknown = { ...FITTING, mark: 'page' };
    expect(listScrollFaults([unknown, { ...unknown, axis: 'sideways' }], true)).toEqual([
      'div "Songs" carries an unknown mark, data-scrolls="page"',
    ]);
  });
});
