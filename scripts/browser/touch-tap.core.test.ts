import { describe, expect, it } from 'vitest';
import {
  findPageTarget,
  judgeTouchTap,
  parseCdpReply,
  parseTapPoint,
  parseTouchTapArguments,
  readReportedEvent,
  TOUCH_TAP_BINDING,
} from './touch-tap.core';

const REAL_TAP = [
  { type: 'pointerdown', pointerType: 'touch', isOnTarget: true },
  { type: 'touchstart', pointerType: '', isOnTarget: true },
  { type: 'touchend', pointerType: '', isOnTarget: true },
  { type: 'click', pointerType: 'touch', isOnTarget: true },
];

describe('judgeTouchTap', () => {
  it('accepts a tap that arrived as touch on the target', () => {
    expect(judgeTouchTap(REAL_TAP)).toStrictEqual({ isRealTouch: true, problems: [] });
  });

  it('refuses the mouse press argent 0.22.1 to 0.30.1 send for gesture-tap on Chromium', () => {
    expect(
      judgeTouchTap([
        { type: 'pointerdown', pointerType: 'mouse', isOnTarget: true },
        { type: 'click', pointerType: 'mouse', isOnTarget: true },
      ]),
    ).toStrictEqual({
      isRealTouch: false,
      problems: [
        'no touchstart reached the target',
        'no pointerdown with pointerType touch reached the target',
        'no click with pointerType touch reached the target',
      ],
    });
  });

  it('refuses a touch that landed on something other than the target', () => {
    const missed = REAL_TAP.map((event) => ({ ...event, isOnTarget: false }));
    expect(judgeTouchTap(missed).isRealTouch).toBe(false);
  });

  it('accepts a long press with no click on the target, since the lift lands on what opened', () => {
    const held = REAL_TAP.filter((event) => event.type !== 'click');
    expect(judgeTouchTap(held, true)).toStrictEqual({ isRealTouch: true, problems: [] });
    expect(judgeTouchTap(held).problems).toStrictEqual([
      'no click with pointerType touch reached the target',
    ]);
  });
});

describe('parseTouchTapArguments', () => {
  it('needs a selector', () => {
    expect(parseTouchTapArguments([])).toBeNull();
    expect(parseTouchTapArguments(['--selector', ''])).toBeNull();
  });

  it('defaults to a tap on CDP 9222, on whichever page comes first', () => {
    expect(parseTouchTapArguments(['--selector', 'button'])).toStrictEqual({
      selector: 'button',
      port: 9222,
      pageUrlPart: '',
      holdMilliseconds: 60,
    });
  });

  it('reads every flag', () => {
    expect(
      parseTouchTapArguments([
        '--selector',
        '[aria-label="Stop"]',
        '--port',
        '9333',
        '--page',
        'localhost:5174',
        '--hold',
        '900',
      ]),
    ).toStrictEqual({
      selector: '[aria-label="Stop"]',
      port: 9333,
      pageUrlPart: 'localhost:5174',
      holdMilliseconds: 900,
    });
  });

  it.each([['0'], ['-1'], ['1.5'], ['wide']])('falls back on a port of %s', (port) => {
    expect(parseTouchTapArguments(['--selector', 'a', '--port', port])?.port).toBe(9222);
  });
});

const APP_PAGE = {
  type: 'page',
  url: 'http://localhost:5174/rehearsal',
  webSocketDebuggerUrl: 'ws://127.0.0.1:9222/devtools/page/A',
};

describe('findPageTarget', () => {
  it('returns the page whose url contains the part asked for', () => {
    const blankPage = { ...APP_PAGE, url: 'about:blank' };
    expect(findPageTarget([blankPage, APP_PAGE], 'localhost:5174')).toStrictEqual(APP_PAGE);
  });

  it('skips targets that are not pages, and pages missing a field', () => {
    const worker = { ...APP_PAGE, type: 'service_worker' };
    const pageWithoutUrl = { type: 'page', webSocketDebuggerUrl: 'ws://127.0.0.1:9222/x' };
    expect(findPageTarget([worker, pageWithoutUrl, 'page'], '')).toBeNull();
  });

  it('returns null when no page matches', () => {
    expect(findPageTarget([APP_PAGE], 'localhost:9999')).toBeNull();
  });

  it('refuses a listing that is not an array', () => {
    expect(() => findPageTarget({ pages: [APP_PAGE] }, '')).toThrow();
  });
});

describe('parseCdpReply', () => {
  it('reads the value a Runtime.evaluate call returned', () => {
    expect(
      parseCdpReply(JSON.stringify({ id: 3, result: { result: { type: 'number', value: 7 } } })),
    ).toStrictEqual({ id: 3, result: { result: { value: 7 } } });
  });

  it('reads an error reply', () => {
    expect(parseCdpReply('{"id":4,"error":{"code":-32000,"message":"no node"}}')).toStrictEqual({
      id: 4,
      error: { message: 'no node' },
    });
  });

  it('reads an event, which carries no id', () => {
    expect(parseCdpReply('{"method":"Page.loadEventFired","params":{}}')).toStrictEqual({});
  });

  it.each([
    ['an id that is not a number', '{"id":"3"}'],
    ['an error with no message', '{"id":3,"error":{}}'],
    ['text that is not JSON', 'not json'],
  ])('refuses %s', (_label, message) => {
    expect(() => parseCdpReply(message)).toThrow();
  });
});

describe('parseTapPoint', () => {
  it('reads the centre the preparation script measured', () => {
    expect(parseTapPoint({ x: 187.5, y: 406 })).toStrictEqual({ x: 187.5, y: 406 });
  });

  it('returns null when the selector matched nothing', () => {
    expect(parseTapPoint(null)).toBeNull();
  });

  it('refuses a point with a coordinate that is not a number', () => {
    expect(() => parseTapPoint({ x: '187', y: 406 })).toThrow();
  });
});

function bindingMessage(name: string, payload: string): string {
  return JSON.stringify({ method: 'Runtime.bindingCalled', params: { name, payload } });
}

describe('readReportedEvent', () => {
  it('reads an event the page reported through the binding', () => {
    const event = { type: 'click', pointerType: 'touch', isOnTarget: true };
    expect(
      readReportedEvent(bindingMessage(TOUCH_TAP_BINDING, JSON.stringify(event))),
    ).toStrictEqual(event);
  });

  it('ignores a call to another binding', () => {
    const event = { type: 'click', pointerType: 'touch', isOnTarget: true };
    expect(readReportedEvent(bindingMessage('somethingElse', JSON.stringify(event)))).toBeNull();
  });

  it('ignores a reply and any other protocol event', () => {
    expect(readReportedEvent(JSON.stringify({ id: 3, result: {} }))).toBeNull();
    expect(
      readReportedEvent(JSON.stringify({ method: 'Runtime.consoleAPICalled', params: {} })),
    ).toBeNull();
  });

  it('ignores a payload that is not an input event', () => {
    expect(readReportedEvent(bindingMessage(TOUCH_TAP_BINDING, '{"type":"click"}'))).toBeNull();
  });
});
