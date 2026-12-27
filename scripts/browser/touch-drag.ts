import {
  closeSession,
  createSender,
  emulateTouch,
  openSession,
  pause,
  PROBE_SIGNAL,
  READ_PAGE_SCRIPT,
  RESET_PROBE_SCRIPT,
} from './cdp-session';
import { FIRST_VISIBLE_SCRIPT } from './first-visible';
import {
  interpolateDragPath,
  resolveDragEnd,
  judgeTouchDrag,
  parseDragEnds,
  isOverDestination,
  parseTouchDragArguments,
  TOUCH_DRAG_BINDING,
  type TouchDragOptions,
} from './touch-drag.core';
import { readReportedEvent, type RecordedInputEvent, type TapPoint } from './touch-tap.core';

const USAGE = [
  'usage: pnpm exec tsx scripts/browser/touch-drag.ts --from <target> (--to <target> | --by <dx>,<dy>)',
  '         --socket <ws url of the page> [--steps 8] [--press 0] [--hold 60]',
  '',
  'Drags with a real touch through CDP Input.dispatchTouchEvent, on the page',
  'of --socket (scripts/phone.sh passes the active tab of its session), with',
  'touch emulation on at the session viewport: touchStart at the centre of the first',
  'visible --from match, --steps touchMove events, touchEnd at the centre of the',
  'first visible --to match, or --by CSS pixels away from where it started (a',
  'swipe, such as --by -120,0). A target is a CSS selector, or text=<name> for',
  'the innermost element whose aria-label or text, as written or as rendered (CSS uppercase), is exactly <name>.',
  'Prints which events reached the page. Exits 1',
  'unless a touchstart reached --from, a touchmove and a touchend fired, no',
  'pointercancel said the browser took the gesture to pan, and, with --to, the',
  'touch lifted over --to, or over --from when the page carried it under the finger and',
  'slid --to away, as a sortable list does. A --by swipe accepts a pointercancel: touch events',
  'still reach the page, so read the page back for whether it acted.',
  '--press keeps the touch still that many ms before it moves, for a row that lifts only',
  'after a long press. --hold keeps it down that many ms after the last move, to',
  'screenshot the page mid-gesture.',
  'Whether the page acted on the drag is yours to read back.',
  '',
].join('\n');

const PAGE_LEFT = 'the drag navigated away before the page could be read';
const TOUCH_STEP_MILLISECONDS = 60;
const SETTLE_MILLISECONDS = 300;
const TOUCH_RADIUS = 12;
const LIFT_TARGETS_GLOBAL = '__touchDragLiftTargets';
const PAGE_EVENTS = [
  'pointerdown',
  'touchstart',
  'touchmove',
  'touchend',
  'pointerup',
  'pointercancel',
  'touchcancel',
];
const EVENTS_THAT_FOLLOW_A_REMOVED_TARGET = ['touchmove', 'touchend', 'touchcancel'];

function buildPreparationScript(options: TouchDragOptions): string {
  return `(() => {
    ${FIRST_VISIBLE_SCRIPT}
    const origin = firstVisible(${JSON.stringify(options.fromSelector)});
    const destination = ${
      options.offset === null ? `firstVisible(${JSON.stringify(options.toSelector)})` : 'null'
    };
    const centre = (element) => {
      if (element === undefined || element === null) return null;
      const box = element.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    };
    if (origin === undefined || destination === undefined) {
      return { from: centre(origin), to: centre(destination) };
    }
    origin.scrollIntoView({ block: 'center' });
    window.${LIFT_TARGETS_GLOBAL} = [destination, origin];
    ${RESET_PROBE_SCRIPT}
    const reported = new WeakSet();
    const report = (event) => {
      if (reported.has(event)) return;
      reported.add(event);
      window.${TOUCH_DRAG_BINDING}(JSON.stringify({
        type: event.type,
        pointerType: event.pointerType ?? '',
        isOnTarget: event.target instanceof Node && origin.contains(event.target),
      }));
    };
    const listening = { capture: true, signal: ${PROBE_SIGNAL} };
    for (const type of ${JSON.stringify(PAGE_EVENTS)}) {
      document.addEventListener(type, report, listening);
    }
    for (const type of ${JSON.stringify(EVENTS_THAT_FOLLOW_A_REMOVED_TARGET)}) {
      origin.addEventListener(type, report, listening);
    }
    return { from: centre(origin), to: centre(destination) };
  })()`;
}

function buildIsOverDestinationScript(point: TapPoint): string {
  return `document
    .elementsFromPoint(${String(point.x)}, ${String(point.y)})
    .some((element) => window.${LIFT_TARGETS_GLOBAL}.some((target) => target.contains(element)))`;
}

function toTouchPoint(point: TapPoint) {
  return { ...point, radiusX: TOUCH_RADIUS, radiusY: TOUCH_RADIUS, force: 1 };
}

function describeMissingEnd(isFromMissing: boolean, options: TouchDragOptions): string {
  const selector = isFromMissing ? options.fromSelector : options.toSelector;
  return `no visible element matches ${selector}; a match in a closed <details> or under display: none is hidden, one below the fold is scrolled to`;
}

async function didDragArriveAsTouch(options: TouchDragOptions): Promise<boolean> {
  const socket = await openSession(options.socketUrl);
  const send = createSender(socket);
  const reported: RecordedInputEvent[] = [];
  socket.addEventListener('message', (message) => {
    const event = readReportedEvent(String(message.data), TOUCH_DRAG_BINDING);
    if (event !== null) reported.push(event);
  });
  try {
    await send('Runtime.enable');
    await send('Runtime.addBinding', { name: TOUCH_DRAG_BINDING });
    await emulateTouch(send);
    const measured = parseDragEnds(
      await send('Runtime.evaluate', {
        expression: buildPreparationScript(options),
        returnByValue: true,
      }),
    );
    const ends = { from: measured.from, to: resolveDragEnd(measured, options.offset) };
    if (ends.from === null || ends.to === null) {
      throw new Error(describeMissingEnd(ends.from === null, options));
    }
    await send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [toTouchPoint(ends.from)],
    });
    await pause(options.pressMilliseconds);
    for (const point of interpolateDragPath(ends.from, ends.to, options.steps)) {
      await pause(TOUCH_STEP_MILLISECONDS);
      await send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [toTouchPoint(point)],
      });
    }
    await pause(options.holdMilliseconds);
    const isLiftOverDestination =
      options.offset !== null ||
      isOverDestination(
        await send('Runtime.evaluate', {
          expression: buildIsOverDestinationScript(ends.to),
          returnByValue: true,
        }),
      );
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pause(SETTLE_MILLISECONDS);
    const page = await send('Runtime.evaluate', {
      expression: READ_PAGE_SCRIPT,
      returnByValue: true,
    }).catch(() => PAGE_LEFT);
    const verdict = judgeTouchDrag(reported, isLiftOverDestination, options.offset !== null);
    process.stdout.write(
      `${JSON.stringify(
        {
          from: { selector: options.fromSelector, point: ends.from },
          to: { selector: options.toSelector, offset: options.offset, point: ends.to },
          steps: options.steps,
          isLiftOverDestination,
          page,
          events: reported,
          verdict,
        },
        null,
        2,
      )}\n`,
    );
    return verdict.isRealDrag;
  } finally {
    await closeSession(socket);
  }
}

const options = parseTouchDragArguments(process.argv.slice(2));
if (options === null) {
  process.stderr.write(USAGE);
  process.exit(2);
}
const isRealDrag = await didDragArriveAsTouch(options).catch((error: unknown) => {
  process.stderr.write(`[touch-drag] ${error instanceof Error ? error.message : String(error)}\n`);
  return false;
});
process.exit(isRealDrag ? 0 : 1);
