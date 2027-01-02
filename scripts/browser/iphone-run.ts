import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCROLL_SCAN } from '../screens/scroll-scan-script.ts';
import type { LayoutDefect } from '../screens/layout-scan.ts';
import { describeMisfits, LAYOUT_SCAN } from '../screens/layout-scan-script.ts';
import { FIRST_VISIBLE_SCRIPT } from './first-visible.ts';
import { type IphoneStep, parseSteps, readField } from './iphone-steps.core.ts';

const [stepsPath = '', outDirectory = '', udid = '', wdaPath = ''] = process.argv.slice(2);
const SERVER = 'http://127.0.0.1:4723';
const ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';
const TARGET_WAIT_MILLISECONDS = 15_000;
const POLL_MILLISECONDS = 500;
const MOST_LOST_TAPS = 5;
const MOST_LAUNCHES = 3;
const UNINSPECTED_LAUNCH_MILLISECONDS = 30_000;
const INSTALLED_PAGE_WAIT_MILLISECONDS = 60_000;
const LONGEST_IOS_WAIT_MILLISECONDS = 120_000;
const LONGEST_CALL_MILLISECONDS = 300_000;
const SETTLE_MILLISECONDS = 1000;
const CALIBRATION_ATTEMPTS = 5;
const BRING_IN_SIGHT_SCRIPT = `((element) => {
  const isInSight = () => {
    const box = element.getBoundingClientRect();
    const middle = box.top + box.height / 2 - visualViewport.offsetTop;
    return middle > 0 && middle < visualViewport.height;
  };
  if (!isInSight()) element.scrollIntoView({ block: 'center' });
  return isInSight();
})`;
const SAFARI_TIP = "label BEGINSWITH 'View Bookmarks'";
const TIP_CLOSE_BUTTON = "type == 'XCUIElementTypeButton' AND label CONTAINS[c] 'close'";
const SAFARI = 'com.apple.mobilesafari';
const HOME_SCREEN = 'com.apple.springboard';
const HOME_SCREEN_APP = 'com.apple.webapp';
const SHARE_BUTTON =
  "type == 'XCUIElementTypeButton' AND (name == 'ShareButton' OR label == 'Share') AND visible == 1";
const SAFARI_MENU =
  "name == 'MoreMenuButton' OR (type == 'XCUIElementTypeButton' AND label == 'More')";
const ADD_TO_HOME_SCREEN = "label == 'Add to Home Screen' AND visible == 1";
const MORE_ACTIONS = "type == 'XCUIElementTypeCell' AND label == 'View More'";
const CONFIRM_BUTTON = "type == 'XCUIElementTypeButton' AND label == 'Add' AND visible == 1";

const STOP_ANIMATIONS_SCRIPT = `document.head.append(Object.assign(document.createElement('style'), {
  textContent: '*, ::before, ::after { animation: none !important }',
}));`;

const MEASURE_SCRIPT = `const answer = arguments[arguments.length - 1];
const scrolls = ${SCROLL_SCAN};
${LAYOUT_SCAN}(scrolls.startsWith('[')).then(
  (misfits) => answer(JSON.stringify({ size: innerWidth + 'x' + innerHeight, hidden: Math.round(innerHeight - visualViewport.height), scrolls, misfits })),
  (error) => answer(JSON.stringify({ size: String(error), hidden: 0, scrolls: 'not measured', misfits: [] })),
);`;

const DEVICE_LOG_COMMAND = `xcrun simctl spawn "$UDID" log show --last 6m --style compact \\
  --predicate 'process == "Web" OR process BEGINSWITH "com.apple.WebKit" OR eventMessage CONTAINS "com.apple.webapp"' \\
  > "$LOG_FILE"`;

interface Measured {
  readonly size: string;
  readonly hidden: number;
  readonly scrolls: string;
  readonly misfits: readonly LayoutDefect[];
}

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function log(line: string): void {
  process.stdout.write(`${line}\n`);
  appendFileSync(join(outDirectory, 'run.log'), `${line}\n`);
}

async function call(
  method: 'POST' | 'DELETE' | 'GET',
  path: string,
  body?: object,
): Promise<unknown> {
  const response = await fetch(`${SERVER}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    signal: AbortSignal.timeout(LONGEST_CALL_MILLISECONDS),
    ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
  });
  const value = readField(await response.json(), 'value');
  if (!response.ok) throw new Error(`${path}: ${String(readField(value, 'message'))}`);
  return value;
}

mkdirSync(outDirectory, { recursive: true });
const steps = parseSteps(readFileSync(stepsPath, 'utf8'));
const created = await call('POST', '/session', {
  capabilities: {
    alwaysMatch: {
      platformName: 'iOS',
      browserName: 'Safari',
      'appium:automationName': 'XCUITest',
      'appium:udid': udid,
      'appium:usePreinstalledWDA': true,
      'appium:prebuiltWDAPath': wdaPath,
      'appium:nativeWebTap': true,
      'appium:additionalWebviewBundleIds': [HOME_SCREEN_APP],
      'appium:isHeadless': true,
      'appium:wdaLaunchTimeout': 240_000,
      'appium:simulatorStartupTimeout': 240_000,
      'appium:webviewConnectTimeout': 240_000,
      'appium:newCommandTimeout': 600,
    },
  },
});
const session = `/session/${String(readField(created, 'sessionId'))}`;
const evaluate = (script: string) => call('POST', `${session}/execute/sync`, { script, args: [] });
const runMobile = (command: string, options: object = {}) =>
  call('POST', `${session}/execute/sync`, { script: `mobile: ${command}`, args: [options] });

async function getTarget(target: string): Promise<string> {
  for (let waited = 0; waited <= TARGET_WAIT_MILLISECONDS; waited += POLL_MILLISECONDS) {
    const found = await evaluate(
      `${FIRST_VISIBLE_SCRIPT} return firstVisible(${JSON.stringify(target)}) ?? null;`,
    );
    const element = readField(found, ELEMENT_KEY);
    if (typeof element === 'string') {
      if (
        await evaluate(
          `${FIRST_VISIBLE_SCRIPT} return ${BRING_IN_SIGHT_SCRIPT}(firstVisible(${JSON.stringify(target)}));`,
        )
      )
        return element;
      throw new Error(
        `${target} is off the screen or under the keyboard, so no finger can reach it`,
      );
    }
    await pause(POLL_MILLISECONDS);
  }
  throw new Error(`no visible element matches ${target}`);
}

function keepDeviceLog(name: string): void {
  execFileSync('/bin/sh', ['-c', DEVICE_LOG_COMMAND], {
    env: { ...process.env, UDID: udid, LOG_FILE: join(outDirectory, `${name}.log`) },
  });
}

async function shoot(name: string): Promise<void> {
  const picture = join(outDirectory, `${name}.png`);
  execFileSync('xcrun', ['simctl', 'io', udid, 'screenshot', picture]);
  const orientation = await call('GET', `${session}/orientation`);
  if (orientation === 'LANDSCAPE') execFileSync('/usr/bin/sips', ['--rotate', '270', picture]);
}

async function shootAndMeasure(name: string): Promise<void> {
  await shoot(name);
  const measured = await call('POST', `${session}/execute/async`, {
    script: MEASURE_SCRIPT,
    args: [],
  });
  const { size, hidden, scrolls, misfits }: Measured = JSON.parse(String(measured));
  log(`${name}, ${size}: ${scrolls === '[]' ? 'fits' : scrolls}`);
  for (const line of describeMisfits(misfits)) log(line);
  if (hidden > 0)
    log(
      `  the keyboard covers the last ${hidden} px, which this measure does not judge: look there`,
    );
}

async function inNativeContext(act: () => Promise<unknown>): Promise<void> {
  await call('POST', `${session}/context`, { name: 'NATIVE_APP' });
  try {
    await act();
  } finally {
    await returnToPage();
  }
}

async function returnToPage(): Promise<void> {
  const deadline = Date.now() + LONGEST_IOS_WAIT_MILLISECONDS;
  for (;;) {
    const contexts = await call('GET', `${session}/contexts`);
    const page = Array.isArray(contexts)
      ? contexts.findLast((context) => String(context).startsWith('WEBVIEW'))
      : undefined;
    if (page !== undefined) {
      await call('POST', `${session}/context`, { name: page });
      return;
    }
    if (Date.now() > deadline) throw new Error('no page of Safari or of an installed app answers');
    await pause(POLL_MILLISECONDS);
  }
}

async function getNativeElement(predicate: string): Promise<string> {
  const element = await call('POST', `${session}/element`, {
    using: '-ios predicate string',
    value: predicate,
  });
  return `${session}/element/${String(readField(element, ELEMENT_KEY))}`;
}

const clickNative = (element: string) => call('POST', `${element}/click`);

async function tapNative(
  predicate: string,
  lookFurther: () => Promise<unknown> = () => pause(POLL_MILLISECONDS),
): Promise<void> {
  const deadline = Date.now() + LONGEST_IOS_WAIT_MILLISECONDS;
  for (;;) {
    const element = await getNativeElement(predicate).catch(() => null);
    const wasStillThereForTheTap =
      element !== null &&
      (await clickNative(element).then(
        () => true,
        () => false,
      ));
    if (wasStillThereForTheTap) return;
    if (Date.now() > deadline) throw new Error(`nothing of iOS to tap matches ${predicate}`);
    await (element === null ? lookFurther() : pause(POLL_MILLISECONDS));
  }
}

async function tapNativeUntilGone(predicate: string): Promise<void> {
  await tapNative(predicate);
  for (let taps = 1; taps < MOST_LOST_TAPS; taps += 1) {
    await pause(SETTLE_MILLISECONDS);
    const element = await getNativeElement(predicate).catch(() => null);
    if (element === null) return;
    await clickNative(element).catch(() => null);
  }
}

async function pressNative(label: string): Promise<void> {
  const button = `type == 'XCUIElementTypeButton' AND label == ${JSON.stringify(label)}`;
  await inNativeContext(() => tapNative(button));
}

async function openSafariMenu(): Promise<void> {
  await getNativeElement(SAFARI_MENU)
    .then(clickNative)
    .catch(() => null);
  await pause(SETTLE_MILLISECONDS);
}

async function showMoreActions(): Promise<void> {
  await getNativeElement(MORE_ACTIONS)
    .catch(() => getNativeElement(SHARE_BUTTON))
    .then(clickNative)
    .catch(() => runMobile('swipe', { direction: 'up' }));
  await pause(SETTLE_MILLISECONDS);
}

function buildHomeScreenWalk(): () => Promise<void> {
  const moves = [
    () => runMobile('pressButton', { name: 'home' }),
    () => runMobile('swipe', { direction: 'left' }),
  ];
  let taken = 0;
  return async () => {
    await moves[taken % moves.length]?.().catch(() => null);
    taken += 1;
    await pause(SETTLE_MILLISECONDS);
  };
}

async function isInstalledPage(context: string): Promise<boolean> {
  await call('POST', `${session}/context`, { name: context });
  return (await evaluate("return matchMedia('(display-mode: standalone)').matches;")) === true;
}

async function didInstalledPageAnswer(): Promise<boolean> {
  const deadline = Date.now() + INSTALLED_PAGE_WAIT_MILLISECONDS;
  while (Date.now() < deadline) {
    const contexts = await call('GET', `${session}/contexts`);
    for (const context of Array.isArray(contexts) ? contexts.map(String) : []) {
      if (!context.startsWith('WEBVIEW')) continue;
      if (await isInstalledPage(context).catch(() => false)) return true;
    }
    await call('POST', `${session}/context`, { name: 'NATIVE_APP' });
    await pause(POLL_MILLISECONDS);
  }
  return false;
}

async function openFromHomeScreen(name: string, launchesLeft = MOST_LAUNCHES): Promise<void> {
  const icon = `type == 'XCUIElementTypeIcon' AND label == ${JSON.stringify(name)} AND visible == 1`;
  await runMobile('activateApp', { bundleId: HOME_SCREEN });
  await runMobile('pressButton', { name: 'home' });
  await tapNative(icon, buildHomeScreenWalk());
  await pause(UNINSPECTED_LAUNCH_MILLISECONDS);
  await shoot(`launch-${launchesLeft}`).catch(() => null);
  if (await didInstalledPageAnswer()) return;
  keepDeviceLog(`blank-launch-${launchesLeft}`);
  await shoot(`blank-launch-${launchesLeft}`).catch(() => null);
  if (launchesLeft === 1) throw new Error(`${name} opened from the home screen and showed no page`);
  await runMobile('terminateApp', { bundleId: HOME_SCREEN_APP }).catch(() => null);
  await openFromHomeScreen(name, launchesLeft - 1);
}

async function install(name: string): Promise<void> {
  await evaluate(STOP_ANIMATIONS_SCRIPT);
  await call('POST', `${session}/context`, { name: 'NATIVE_APP' });
  await tapNative(SHARE_BUTTON, openSafariMenu);
  await tapNative(ADD_TO_HOME_SCREEN, showMoreActions);
  await tapNativeUntilGone(CONFIRM_BUTTON);
  await pause(SETTLE_MILLISECONDS);
  await openFromHomeScreen(name);
  await runMobile('terminateApp', { bundleId: SAFARI }).catch(() => null);
}

async function closeSafariTip(): Promise<void> {
  await inNativeContext(() =>
    getNativeElement(SAFARI_TIP)
      .then(() => getNativeElement(TIP_CLOSE_BUTTON))
      .then(clickNative)
      .catch(() => null),
  );
}

async function calibrateTapsOffThePage(attemptsLeft = CALIBRATION_ATTEMPTS): Promise<void> {
  try {
    await runMobile('calibrateWebToRealCoordinatesTranslation');
  } catch (error) {
    if (attemptsLeft === 1) throw error;
    await pause(SETTLE_MILLISECONDS);
    await calibrateTapsOffThePage(attemptsLeft - 1);
  }
}

async function open(url: string): Promise<void> {
  await calibrateTapsOffThePage();
  await call('POST', `${session}/url`, { url });
  await pause(SETTLE_MILLISECONDS);
  await closeSafariTip();
}

async function typeText(text: string): Promise<void> {
  const presses = Array.from(text, (character) => [
    { type: 'keyDown', value: character },
    { type: 'keyUp', value: character },
  ]);
  await inNativeContext(() =>
    call('POST', `${session}/actions`, {
      actions: [{ type: 'key', id: 'keyboard', actions: presses.flat() }],
    }),
  );
}

async function run(step: IphoneStep): Promise<unknown> {
  switch (step.verb) {
    case 'open':
      return open(step.argument);
    case 'install':
      return install(step.argument);
    case 'tap':
      return call('POST', `${session}/element/${await getTarget(step.argument)}/click`);
    case 'press':
      return pressNative(step.argument);
    case 'type':
      return typeText(step.argument);
    case 'eval':
      return evaluate(`return (${step.argument});`);
    case 'rotate':
      return call('POST', `${session}/orientation`, {
        orientation: step.orientation.toUpperCase(),
      });
    case 'pause':
      return pause(step.milliseconds);
    case 'shot':
      return shootAndMeasure(step.argument);
  }
}

async function recordFailure(position: number): Promise<void> {
  keepDeviceLog(`failed-step-${position}`);
  await shoot(`failed-step-${position}`);
  const screen = await runMobile('source', { format: 'description' });
  writeFileSync(join(outDirectory, `failed-step-${position}.txt`), String(screen));
}

async function didStepAllowTheNext(step: IphoneStep, position: number): Promise<boolean> {
  log(`> ${JSON.stringify(step)}`);
  try {
    const value = await run(step);
    if (step.verb === 'eval') log(JSON.stringify(value));
    if (step.verb !== 'shot' && step.verb !== 'eval') await pause(SETTLE_MILLISECONDS);
    return true;
  } catch (error) {
    process.exitCode = 1;
    log(`FAILED ${error instanceof Error ? error.message : String(error)}`);
    await recordFailure(position).catch(() => null);
    return step.verb !== 'install';
  }
}

try {
  for (const [index, step] of steps.entries()) {
    if (!(await didStepAllowTheNext(step, index + 1))) break;
  }
} finally {
  await call('DELETE', session).catch(() => null);
}
