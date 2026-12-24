// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { absorbSecondTouch } from './second-touch.adapter';

const PRESS = 'pointerdown';
const REST_OF_PRESS = ['mousedown', 'pointerup', 'mouseup', 'click'];
const WHOLE_TOUCH = [PRESS, ...REST_OF_PRESS];

// @FollowsBlueprint test-pure-unit
describe('absorbSecondTouch', () => {
  const button = document.createElement('button');
  const heard = vi.fn<(event: Event) => void>();

  function send(eventNames: readonly string[]): readonly boolean[] {
    return eventNames.map((eventName) =>
      button.dispatchEvent(
        new MouseEvent(eventName, {
          bubbles: true,
          cancelable: true,
          detail: eventName === 'click' ? 1 : 0,
        }),
      ),
    );
  }

  function readHeard(): readonly string[] {
    return heard.mock.calls.map(([event]) => event.type);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.append(button);
    for (const eventName of WHOLE_TOUCH) button.addEventListener(eventName, heard);
  });

  afterEach(() => {
    vi.runAllTimers();
    send([PRESS]);
    vi.useRealTimers();
    button.remove();
    heard.mockClear();
  });

  it('keeps every event of a touch from the page during half a second', () => {
    absorbSecondTouch(window);
    vi.advanceTimersByTime(499);
    expect(send(WHOLE_TOUCH)).toEqual(WHOLE_TOUCH.map(() => false));
    expect(readHeard()).toEqual([]);
  });

  it('keeps a third touch from the page too', () => {
    absorbSecondTouch(window);
    send(WHOLE_TOUCH);
    send(WHOLE_TOUCH);
    expect(readHeard()).toEqual([]);
  });

  it('lets a touch through once half a second has passed', () => {
    absorbSecondTouch(window);
    vi.advanceTimersByTime(500);
    expect(send(WHOLE_TOUCH)).toEqual(WHOLE_TOUCH.map(() => true));
    expect(readHeard()).toEqual(WHOLE_TOUCH);
  });

  it('keeps the end of a touch begun in time from the page, and lets the next one through', () => {
    absorbSecondTouch(window);
    vi.advanceTimersByTime(450);
    send([PRESS]);
    vi.advanceTimersByTime(100);
    send(REST_OF_PRESS);
    expect(readHeard()).toEqual([]);
    send(REST_OF_PRESS);
    expect(readHeard()).toEqual(REST_OF_PRESS);
  });

  it('lets a touch through after one that never ended in a click', () => {
    absorbSecondTouch(window);
    send([PRESS, 'pointerup']);
    vi.advanceTimersByTime(500);
    send(WHOLE_TOUCH);
    expect(readHeard()).toEqual(WHOLE_TOUCH);
  });

  it('lets a touch begun before it end on the page', () => {
    absorbSecondTouch(window);
    expect(send(REST_OF_PRESS)).toEqual(REST_OF_PRESS.map(() => true));
    expect(readHeard()).toEqual(REST_OF_PRESS);
  });

  it('lets a press from the keyboard through, even during a touch', () => {
    absorbSecondTouch(window);
    send([PRESS]);
    button.click();
    expect(readHeard()).toEqual(['click']);
  });

  it('stops listening once half a second and the touch begun in it are over', () => {
    const listening = vi.spyOn(window, 'addEventListener');
    const readStopped = () =>
      listening.mock.calls.map((listener) => {
        const options = listener[2];
        return typeof options === 'object' && options.signal?.aborted;
      });
    const allListeners = (isStopped: boolean) => WHOLE_TOUCH.map(() => isStopped);
    absorbSecondTouch(window);
    send(WHOLE_TOUCH);
    expect(readStopped()).toEqual(allListeners(false));
    vi.advanceTimersByTime(500);
    expect(readStopped()).toEqual(allListeners(true));
    listening.mockClear();
    absorbSecondTouch(window);
    send([PRESS]);
    vi.advanceTimersByTime(500);
    expect(readStopped()).toEqual(allListeners(false));
    send(REST_OF_PRESS);
    expect(readStopped()).toEqual(allListeners(true));
    listening.mockRestore();
  });
});
