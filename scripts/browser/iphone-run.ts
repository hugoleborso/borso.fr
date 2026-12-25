import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIRST_VISIBLE_SCRIPT } from './first-visible.ts';
import { type IphoneStep, parseSteps, readField } from './iphone-steps.core.ts';

const [stepsPath = '', outDirectory = '', udid = '', wdaPath = ''] = process.argv.slice(2);
const SERVER = 'http://127.0.0.1:4723';
const ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';
const TARGET_WAIT_MILLISECONDS = 15_000;
const POLL_MILLISECONDS = 500;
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

async function shoot(name: string): Promise<void> {
  const picture = join(outDirectory, `${name}.png`);
  execFileSync('xcrun', ['simctl', 'io', udid, 'screenshot', picture]);
  const orientation = await call('GET', `${session}/orientation`);
  if (orientation === 'LANDSCAPE') execFileSync('/usr/bin/sips', ['--rotate', '270', picture]);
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
  const contexts = await call('GET', `${session}/contexts`);
  const web = Array.isArray(contexts) ? contexts.at(-1) : undefined;
  await call('POST', `${session}/context`, { name: web });
}

async function getNativeElement(predicate: string): Promise<string> {
  const element = await call('POST', `${session}/element`, {
    using: '-ios predicate string',
    value: predicate,
  });
  return `${session}/element/${String(readField(element, ELEMENT_KEY))}`;
}

const clickNative = (element: string) => call('POST', `${element}/click`);

async function pressNative(label: string): Promise<void> {
  await inNativeContext(async () => {
    const deadline = Date.now() + TARGET_WAIT_MILLISECONDS;
    const button = `type == 'XCUIElementTypeButton' AND label == ${JSON.stringify(label)}`;
    for (;;) {
      const element = await getNativeElement(button).catch(() => null);
      if (element !== null) return clickNative(element);
      if (Date.now() > deadline) throw new Error(`no native button is labelled ${label}`);
      await pause(POLL_MILLISECONDS);
    }
  });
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
    await call('POST', `${session}/execute/sync`, {
      script: 'mobile: calibrateWebToRealCoordinatesTranslation',
      args: [],
    });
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
      return shoot(step.argument);
  }
}

async function play(step: IphoneStep, position: number): Promise<void> {
  log(`> ${JSON.stringify(step)}`);
  try {
    const value = await run(step);
    if (step.verb === 'eval') log(JSON.stringify(value));
    if (step.verb !== 'shot' && step.verb !== 'eval') await pause(SETTLE_MILLISECONDS);
  } catch (error) {
    process.exitCode = 1;
    log(`FAILED ${error instanceof Error ? error.message : String(error)}`);
    await shoot(`failed-step-${position}`);
  }
}

try {
  for (const [index, step] of steps.entries()) await play(step, index + 1);
} finally {
  await call('DELETE', session).catch(() => null);
}
