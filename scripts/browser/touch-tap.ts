import {
  closeSession,
  type CdpSend,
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
  judgeTouchTap,
  parseTapPoint,
  type TapPoint,
  parseTouchTapArguments,
  readReportedEvent,
  type RecordedInputEvent,
  TAP_HOLD_MILLISECONDS,
  TOUCH_TAP_BINDING,
  type TouchTapOptions,
} from './touch-tap.core';

const USAGE = [
  'usage: pnpm exec tsx scripts/browser/touch-tap.ts --selector <css | text=name>',
  '         --socket <ws url of the page> [--hold <ms>]',
  '',
  'Taps the first visible element matching the CSS selector, or, given text=<name>,',
  'the control (button, link, label, role) around the innermost element whose aria-label',
  'or text, as written or as rendered (CSS uppercase), is exactly <name>, a control before a',
  'heading of the same name, and inside the modal when one is open. It scrolls only to a target off screen, and waits until nothing',
  "covers the target's centre, or else takes a point where the target shows, then taps with a real touch",
  'through CDP Input.dispatchTouchEvent on --socket (phone.sh passes its active tab),',
  'with touch emulation at the current viewport, and prints which events reached it.',
  'coverBeforeScroll is what covered the target where the page stood.',
  'Exits 1 when the tap did not arrive as touch on the element. A longer --hold is a long',
  'press: it prints the page during the hold too, and needs no click on the element.',
  '',
].join('\n');

const PAGE_LEFT = 'the tap navigated away before the page could be read';
const SETTLE_MILLISECONDS = 300;
const TOUCH_RADIUS = 12;
const TAP_TARGET_GLOBAL = '__borsoTapTarget';
const COVER_WAIT_MILLISECONDS = 5000;
const COVER_POLL_MILLISECONDS = 100;

function buildPreparationScript(selector: string): string {
  return `(() => {
    ${FIRST_VISIBLE_SCRIPT}
    const target = firstVisible(${JSON.stringify(selector)});
    if (target === undefined) return null;
    window.${TAP_TARGET_GLOBAL} = target;
    const coverBeforeScroll = ${COVER_SCRIPT};
    const { top, height } = target.getBoundingClientRect();
    const centre = top + height / 2;
    if (centre < 0 || centre > innerHeight) target.scrollIntoView({ block: 'center' });
    ${RESET_PROBE_SCRIPT}
    for (const type of ['pointerdown', 'touchstart', 'touchend', 'click']) {
      document.addEventListener(type, (event) => {
        window.${TOUCH_TAP_BINDING}(JSON.stringify({
          type,
          pointerType: event.pointerType ?? '',
          isOnTarget: event.target instanceof Node && target.contains(event.target),
        }));
      }, { capture: true, signal: ${PROBE_SIGNAL} });
    }
    return coverBeforeScroll ?? 'nothing';
  })()`;
}

const FIND_BARE_POINT_SCRIPT = `(() => {
  const target = window.${TAP_TARGET_GLOBAL};
  const box = target.getBoundingClientRect();
  const shares = [0.5, 0.25, 0.75, 0.04, 0.96];
  return shares
    .flatMap((down) => shares.map((across) => ({ x: box.left + box.width * across, y: box.top + box.height * down })))
    .find(({ x, y }) => target.contains(document.elementFromPoint(x, y))) ?? null;
})()`;

const COVER_SCRIPT = `(() => {
  const target = window.${TAP_TARGET_GLOBAL};
  const box = target.getBoundingClientRect();
  const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  if (hit !== null && target.contains(hit)) return null;
  if (target.closest('[inert]') !== null) return 'an inert ancestor: a modal is open, so tap body to tap outside it';
  return hit === null ? 'the edge of the screen: its centre is outside' : hit.outerHTML.slice(0, 160);
})()`;

async function getPointToTap(send: CdpSend): Promise<TapPoint> {
  let cover: unknown = null;
  for (let waited = 0; waited <= COVER_WAIT_MILLISECONDS; waited += COVER_POLL_MILLISECONDS) {
    cover = await send('Runtime.evaluate', { expression: COVER_SCRIPT, returnByValue: true });
    if (cover === null) break;
    await pause(COVER_POLL_MILLISECONDS);
  }
  const point = parseTapPoint(
    await send('Runtime.evaluate', { expression: FIND_BARE_POINT_SCRIPT, returnByValue: true }),
  );
  if (point !== null) return point;
  throw new Error(`the whole target stayed covered, its centre by ${String(cover)}`);
}

async function didTapArriveAsTouch(options: TouchTapOptions): Promise<boolean> {
  const socket = await openSession(options.socketUrl);
  const send = createSender(socket);
  const readPage = () =>
    send('Runtime.evaluate', { expression: READ_PAGE_SCRIPT, returnByValue: true }).catch(
      () => PAGE_LEFT,
    );
  const isLongPress = options.holdMilliseconds > TAP_HOLD_MILLISECONDS;
  const events: RecordedInputEvent[] = [];
  socket.addEventListener('message', (message) => {
    const event = readReportedEvent(String(message.data));
    if (event !== null) events.push(event);
  });
  try {
    await send('Runtime.enable');
    await send('Runtime.addBinding', { name: TOUCH_TAP_BINDING });
    await emulateTouch(send);
    const coverBeforeScroll = await send('Runtime.evaluate', {
      expression: buildPreparationScript(options.selector),
      returnByValue: true,
    });
    if (coverBeforeScroll === null)
      throw new Error(
        `no visible element matches ${options.selector}; a match in a closed <details> or under display: none is hidden, one below the fold is scrolled to`,
      );
    const point = await getPointToTap(send);
    const touchPoint = { ...point, radiusX: TOUCH_RADIUS, radiusY: TOUCH_RADIUS, force: 1 };
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touchPoint] });
    await pause(options.holdMilliseconds);
    const pageDuringHold = isLongPress ? await readPage() : undefined;
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await pause(SETTLE_MILLISECONDS);
    const page = await readPage();
    const verdict = judgeTouchTap(events, isLongPress);
    const report = { ...options, coverBeforeScroll, point, pageDuringHold, page, events, verdict };
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return verdict.isRealTouch;
  } finally {
    await closeSession(socket);
  }
}

const options = parseTouchTapArguments(process.argv.slice(2));
if (options === null) {
  process.stderr.write(USAGE);
  process.exit(2);
}
const isRealTouch = await didTapArriveAsTouch(options).catch((error: unknown) => {
  process.stderr.write(`[touch-tap] ${error instanceof Error ? error.message : String(error)}\n`);
  return false;
});
process.exit(isRealTouch ? 0 : 1);
