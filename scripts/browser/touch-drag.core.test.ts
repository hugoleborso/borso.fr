import { describe, expect, it } from 'vitest';
import {
  interpolateDragPath,
  judgeTouchDrag,
  parseDragEnds,
  isOverDestination,
  parseDragOffset,
  parseTouchDragArguments,
  resolveDragEnd,
  TOUCH_DRAG_BINDING,
} from './touch-drag.core';
import { readReportedEvent } from './touch-tap.core';

const PIECE_DRAG = [
  { type: 'pointerdown', pointerType: 'touch', isOnTarget: true },
  { type: 'touchstart', pointerType: '', isOnTarget: true },
  { type: 'touchmove', pointerType: '', isOnTarget: true },
  { type: 'pointerup', pointerType: 'touch', isOnTarget: true },
  { type: 'touchend', pointerType: '', isOnTarget: true },
];

describe('judgeTouchDrag', () => {
  it('accepts a drag the page held from the from element to the to element', () => {
    expect(judgeTouchDrag(PIECE_DRAG, true)).toStrictEqual({ isRealDrag: true, problems: [] });
  });

  it('accepts moves and a lift reported with a target outside the from element', () => {
    const elsewhere = PIECE_DRAG.map((event) =>
      event.type === 'touchstart' ? event : { ...event, isOnTarget: false },
    );
    expect(judgeTouchDrag(elsewhere, true).isRealDrag).toBe(true);
  });

  it('refuses a drag that started on another element and never moved or lifted', () => {
    expect(
      judgeTouchDrag([{ type: 'touchstart', pointerType: '', isOnTarget: false }], true),
    ).toStrictEqual({
      isRealDrag: false,
      problems: [
        'no touchstart reached the from element',
        'no touchmove fired',
        'no touchend fired',
      ],
    });
  });

  it('refuses a drag the browser took to pan the page, measured on an element with no listener', () => {
    const panned = [
      ...PIECE_DRAG,
      { type: 'pointercancel', pointerType: 'touch', isOnTarget: false },
    ];
    expect(judgeTouchDrag(panned, true)).toStrictEqual({
      isRealDrag: false,
      problems: [
        'the browser cancelled the touch to pan or zoom, so the page did not hold the drag',
      ],
    });
  });

  it('accepts a swipe the browser also offered to pan, since touch events still reached the page', () => {
    const panned = [
      ...PIECE_DRAG,
      { type: 'pointercancel', pointerType: 'touch', isOnTarget: false },
    ];
    expect(judgeTouchDrag(panned, true, true)).toStrictEqual({ isRealDrag: true, problems: [] });
  });

  it('refuses a drag that lifted somewhere other than the to element', () => {
    expect(judgeTouchDrag(PIECE_DRAG, false)).toStrictEqual({
      isRealDrag: false,
      problems: [
        'the touch lifted over neither the to element nor a from element the page carried',
      ],
    });
  });
});

describe('interpolateDragPath', () => {
  it('steps evenly from just past the start to exactly the end', () => {
    expect(interpolateDragPath({ x: 70, y: 110 }, { x: 282, y: 442 }, 4)).toStrictEqual([
      { x: 123, y: 193 },
      { x: 176, y: 276 },
      { x: 229, y: 359 },
      { x: 282, y: 442 },
    ]);
  });

  it('moves straight to the end in one step', () => {
    expect(interpolateDragPath({ x: 0, y: 0 }, { x: 10, y: -10 }, 1)).toStrictEqual([
      { x: 10, y: -10 },
    ]);
  });
});

describe('resolveDragEnd', () => {
  const ends = { from: { x: 200, y: 400 }, to: { x: 10, y: 20 } };

  it('keeps the measured end of a drag to an element', () => {
    expect(resolveDragEnd(ends, null)).toStrictEqual({ x: 10, y: 20 });
  });

  it('ends a swipe the offset away from where it started', () => {
    expect(resolveDragEnd(ends, { x: -120, y: 8 })).toStrictEqual({ x: 80, y: 408 });
  });

  it('has no end for a swipe whose start matched nothing', () => {
    expect(resolveDragEnd({ from: null, to: null }, { x: -120, y: 0 })).toBeNull();
  });
});

describe('parseDragOffset', () => {
  it('reads a signed horizontal and vertical offset', () => {
    expect(parseDragOffset('-120,0')).toStrictEqual({ x: -120, y: 0 });
    expect(parseDragOffset('90,-60')).toStrictEqual({ x: 90, y: -60 });
  });

  it('refuses anything that is not two whole numbers joined by a comma', () => {
    expect(parseDragOffset(undefined)).toBeNull();
    expect(parseDragOffset('')).toBeNull();
    expect(parseDragOffset('-120')).toBeNull();
    expect(parseDragOffset('-120, 0')).toBeNull();
    expect(parseDragOffset('x-120,0')).toBeNull();
    expect(parseDragOffset('-120,0x')).toBeNull();
    expect(parseDragOffset('1.5,0')).toBeNull();
  });
});

describe('parseDragEnds', () => {
  it('reads both centres the preparation script measured', () => {
    expect(parseDragEnds({ from: { x: 70, y: 110 }, to: { x: 282, y: 442 } })).toStrictEqual({
      from: { x: 70, y: 110 },
      to: { x: 282, y: 442 },
    });
  });

  it('keeps the end whose selector matched nothing as null', () => {
    expect(parseDragEnds({ from: null, to: { x: 1, y: 2 } })).toStrictEqual({
      from: null,
      to: { x: 1, y: 2 },
    });
  });

  it('refuses a value that is not a pair of ends', () => {
    expect(() => parseDragEnds(null)).toThrow();
    expect(() => parseDragEnds({ from: { x: '70', y: 110 }, to: null })).toThrow();
  });
});

describe('isOverDestination', () => {
  it('reads the answer of the hit test', () => {
    expect(isOverDestination(true)).toBe(true);
    expect(isOverDestination(false)).toBe(false);
  });

  it('refuses anything that is not a boolean', () => {
    expect(() => isOverDestination('true')).toThrow();
  });
});

describe('parseTouchDragArguments', () => {
  const PAGE_SOCKET = 'ws://127.0.0.1:9222/devtools/page/A';
  const ON_PAGE = ['--socket', PAGE_SOCKET];

  it('needs an origin, one destination and the socket of the page', () => {
    expect(parseTouchDragArguments([])).toBeNull();
    expect(parseTouchDragArguments([...ON_PAGE, '--from', '#a'])).toBeNull();
    expect(parseTouchDragArguments([...ON_PAGE, '--to', '#b'])).toBeNull();
    expect(parseTouchDragArguments([...ON_PAGE, '--by', '-120,0'])).toBeNull();
    expect(parseTouchDragArguments([...ON_PAGE, '--from', '', '--to', '#b'])).toBeNull();
    expect(parseTouchDragArguments([...ON_PAGE, '--from', '#a', '--to', ''])).toBeNull();
    expect(parseTouchDragArguments([...ON_PAGE, '--from', '#a', '--by', 'left'])).toBeNull();
    expect(
      parseTouchDragArguments([...ON_PAGE, '--from', '#a', '--to', '#b', '--by', '-120,0']),
    ).toBeNull();
    expect(parseTouchDragArguments(['--from', '#a', '--to', '#b'])).toBeNull();
    expect(parseTouchDragArguments(['--from', '#a', '--to', '#b', '--socket', ''])).toBeNull();
  });

  it('reads a swipe, with eight steps, no press and a 60 ms hold by default', () => {
    expect(
      parseTouchDragArguments([...ON_PAGE, '--from', '#chart', '--by', '-120,8']),
    ).toStrictEqual({
      fromSelector: '#chart',
      toSelector: '',
      offset: { x: -120, y: 8 },
      steps: 8,
      pressMilliseconds: 0,
      holdMilliseconds: 60,
      socketUrl: PAGE_SOCKET,
    });
  });

  it('reads a drag and every flag', () => {
    expect(
      parseTouchDragArguments([
        ...ON_PAGE,
        '--from',
        '#a',
        '--to',
        '#b',
        '--steps',
        '20',
        '--press',
        '300',
        '--hold',
        '1500',
      ]),
    ).toStrictEqual({
      fromSelector: '#a',
      toSelector: '#b',
      offset: null,
      steps: 20,
      pressMilliseconds: 300,
      holdMilliseconds: 1500,
      socketUrl: PAGE_SOCKET,
    });
  });
});

describe('readReportedEvent with the drag binding', () => {
  const event = { type: 'touchmove', pointerType: '', isOnTarget: true };

  function bindingMessage(name: string): string {
    return JSON.stringify({
      method: 'Runtime.bindingCalled',
      params: { name, payload: JSON.stringify(event) },
    });
  }

  it('reads an event reported through the drag binding', () => {
    expect(readReportedEvent(bindingMessage(TOUCH_DRAG_BINDING), TOUCH_DRAG_BINDING)).toStrictEqual(
      event,
    );
  });

  it('ignores a tap report while reading the drag binding', () => {
    expect(readReportedEvent(bindingMessage('__touchTapReport'), TOUCH_DRAG_BINDING)).toBeNull();
  });
});
