import { cpus } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { Browser, Page } from 'playwright';
import { LIVE_CONNECTION_EVENT } from '../../packages/shared/realtime/browser/connect-while-read.core';
import { launchChromium, WITHOUT_3D } from '../browser/chromium.setup';
import { SCREENS, SCROLL_SCAN } from '../hooks/checks/screen-fits.core';
import { startAnswerServer, type AnswerServer } from './answer-server';
import { describeConnections, type FoundDefect } from './defect-report.core';
import { LAYOUT_SCAN } from './layout-scan-script';
import type { LayoutDefect } from './layout-scan';
import type { Visit } from './screen-walk.core';
import type { Condition, ScreenWalk, WalkStep } from './screen-walk.types';
import { TYPED_VALUE_SCAN } from './typed-value-scan-script';
import type { TypedValueDefect } from './typed-value-scan';

const STEP_TIMEOUT_MS = 10_000;
const SETTLED_AGAIN_MS = 200;
const LAST_RETRY_MS = 1500;
const SERVER_FAILURE = 500;
const LEAVES = 'freezes, crashes or reloads on its own';
const FRAME_LIMIT_MS = 500;
const VISIT_LIMIT_MS = 120_000;
const CLOSE_LIMIT_MS = 5000;
const PAGES_PER_CORE = 2;
const PHONE_WIDTH_LIMIT = 1000;
const LAUNCH_ARGUMENTS = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
const SETTLE = `(async (quietMs, limitMs) => {
  const deadline = performance.now() + limitMs;
  let changedAt = performance.now();
  const observer = new MutationObserver(() => { changedAt = performance.now(); });
  observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const frame = () => new Promise((resolve) => {
    requestAnimationFrame(resolve);
    setTimeout(resolve, ${String(FRAME_LIMIT_MS)});
  });
  await frame();
  do {
    for (const motion of document.getAnimations())
      if (motion.effect?.getComputedTiming().endTime !== Infinity) try { motion.finish(); } catch {}
    await frame();
  } while ((window.openReads > 0 || performance.now() - changedAt < quietMs) && performance.now() < deadline);
  observer.disconnect();
  await document.fonts.ready;
  await frame();
})`;
const COUNT_READS = `(() => {
  window.openReads = 0;
  const ask = window.fetch.bind(window);
  window.fetch = async (...request) => {
    window.openReads += 1;
    try { const answer = await ask(...request); await answer.clone().arrayBuffer(); return answer; } finally { setTimeout(() => { window.openReads -= 1; }); }
  };
})()`;

const MEASURE_SCREEN = `window.measureScreen = async (shouldFit) => {
  const isBehindASheet = () => [...document.querySelectorAll('[role=dialog],[role=alertdialog],dialog[open]')].some((sheet) => sheet.checkVisibility());
  const measure = async (quietMs) => {
    await ${SETTLE}(quietMs, 3000);
    const scrolls = shouldFit ? ${SCROLL_SCAN} : '[]';
    return { scrolls: scrolls.startsWith('[') ? JSON.parse(scrolls) : isBehindASheet() ? [] : [scrolls], layout: await ${LAYOUT_SCAN}(shouldFit) };
  };
  const quick = await measure(20);
  return quick.scrolls.length + quick.layout.length === 0 ? quick : await measure(300);
}`;

const START_CLOCK_AT = `((fixed) => {
  const RealDate = Date;
  const readNow = () => fixed + Math.floor(performance.now());
  window.Date = class extends RealDate {
    constructor(...parts) { super(...(parts.length === 0 ? [readNow()] : parts)); }
    static now() { return readNow(); }
  };
})`;

const BLANK_TEST = `document.body.innerText.trim() === '' && document.querySelector('img,svg,canvas,video,input') === null`;

interface Walked {
  readonly found: FoundDefect[];
  readonly bannersSeen: Set<string>;
  readonly measured: string[];
}

interface WalkOptions {
  readonly folder: string;
  readonly walk: ScreenWalk;
  readonly visits: readonly Visit[];
  readonly shots: string | null;
  readonly loadingTexts: readonly string[];
  readonly visitLimitMs?: number;
  readonly isTypedOnly?: boolean;
}

interface OpenedVisit extends Pick<WalkOptions, 'walk' | 'shots' | 'loadingTexts'> {
  readonly visit: Visit;
  readonly server: AnswerServer;
  readonly sizes: typeof SCREENS;
  readonly visitLimitMs: number;
  readonly isTypedOnly: boolean;
  readonly walked: Walked;
  readonly wrong: string[];
  readonly connections: Set<string>;
}

async function takeSteps(page: Page, steps: readonly WalkStep[]): Promise<void> {
  for (const step of steps) {
    if (typeof step === 'string') await page.locator(step).first().click();
    else if ('field' in step) await page.locator(step.field).first().fill(step.text);
    else if ('key' in step) await page.keyboard.press(step.key);
    else if ('press' in step) await page.locator(step.press).first().dispatchEvent('click');
    else if ('select' in step) await page.locator(step.select).first().selectOption(step.option);
    else {
      await page
        .locator(step.on ?? 'body')
        .first()
        .waitFor({ state: 'attached' });
      await page.evaluate(step.run);
    }
    await settle(page);
  }
}

async function settle(page: Page, quietMs = 60, limitMs = 3000): Promise<void> {
  await page.evaluate(`${SETTLE}(${String(quietMs)}, ${String(limitMs)})`);
}

function selectLoading(loadingTexts: readonly string[]): string {
  const quoted = loadingTexts.map((text) => JSON.stringify(text));
  return [
    '[aria-busy=true]',
    ...quoted.flatMap((text) => [`:text-is(${text})`, `[aria-label=${text}]`]),
  ].join(', ');
}

async function listLoadingFaults(
  page: Page,
  { visit: { isLoading }, loadingTexts }: OpenedVisit,
): Promise<readonly string[]> {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  const loading = page.locator(selectLoading(loadingTexts)).filter({ visible: true }).first();
  for (;;) {
    const faults = [
      ...(!isLoading && (await loading.isVisible()) ? ['still loads'] : []),
      ...((await page.evaluate<boolean>(BLANK_TEST)) ? ['shows nothing'] : []),
    ];
    if (faults.length === 0 || Date.now() > deadline) return faults;
    await settle(page, SETTLED_AGAIN_MS);
  }
}

async function listFailures(
  page: Page,
  { walk, server: { refusedReads } }: OpenedVisit,
): Promise<readonly string[]> {
  if (refusedReads.size > 0) await page.waitForTimeout(LAST_RETRY_MS);
  const shown: string[] = [];
  for (const selector of walk.wrongScreens)
    if (await page.locator(selector).filter({ visible: true }).first().isVisible())
      shown.push(`shows ${selector}`);
  return [
    ...[...refusedReads]
      .filter(([, status]) => status >= SERVER_FAILURE)
      .map(([read, status]) => `asks ${read}, which fails with ${String(status)}`),
    ...shown,
  ];
}

function describeFailure(error: unknown): string {
  const text = stripVTControlCharacters(String(error));
  if (/context was destroyed|Target crashed/u.test(text)) return LEAVES;
  const awaited = /waiting for (.*)/u.exec(text)?.[1];
  return awaited === undefined ? (text.split('\n')[0] ?? text) : `finds no ${awaited}`;
}

interface ScreenScan {
  readonly scrolls: readonly string[];
  readonly layout: readonly LayoutDefect[];
}

async function shoot(page: Page, shots: string | null, words: readonly string[]): Promise<void> {
  if (shots === null) return;
  const file = words.join(' ').replaceAll(/[^\w]+/gu, '-');
  await page.screenshot({ path: join(shots, `${file}.png`) });
}

async function measure(
  page: Page,
  { visit, sizes, shots, walked }: OpenedVisit,
  condition: Condition,
): Promise<void> {
  for (const { width, height, fits } of sizes) {
    await page.setViewportSize({ width, height });
    const size = `${String(width)}x${String(height)}`;
    const { scrolls, layout } = await page.evaluate<ScreenScan>(
      `window.measureScreen(${String(fits)})`,
    );
    walked.measured.push(size);
    const defects = [
      ...scrolls.map((line) => {
        const [, element = line, rest = ''] =
          /^(.*) (scrolls (?:down|sideways): .*)$/su.exec(line) ?? [];
        return { kind: 'scrolls', element, measure: rest };
      }),
      ...layout,
    ];
    const { name: screen, data } = visit;
    walked.found.push(...defects.map((defect) => ({ ...defect, screen, size, data, condition })));
    if (defects.length > 0) await shoot(page, shots, [visit.name, data, condition, size]);
  }
}

async function watchConnections(
  page: Page,
  { visit, walk: { socket: walked }, connections }: OpenedVisit,
): Promise<void> {
  await page.exposeFunction('noteLiveRead', (updates: string) => {
    connections.add(`updating ${updates}`);
  });
  await page.addInitScript(
    `addEventListener('${LIVE_CONNECTION_EVENT}', ({ detail }) => window.noteLiveRead(JSON.stringify(detail)))`,
  );
  page.on('request', (request) => {
    if (request.resourceType() === 'eventsource') connections.add(request.url());
  });
  await page.routeWebSocket(/^/u, (socket) => {
    const { origin, pathname } = new URL(socket.url());
    connections.add(`${origin}${pathname}`);
    if (walked === undefined || pathname !== walked.path) return;
    for (const said of walked.greet(visit.data, socket.url())) socket.send(JSON.stringify(said));
    socket.onMessage((message) => {
      for (const said of walked.reply?.(String(message), visit.data) ?? [])
        socket.send(JSON.stringify(said));
    });
  });
}

async function openVisit(page: Page, opened: OpenedVisit): Promise<void> {
  const { visit, walk, server, walked, wrong } = opened;
  page.setDefaultTimeout(STEP_TIMEOUT_MS);
  let isTyping = false;
  page.on('pageerror', (error) => {
    if (!isTyping) wrong.push(`throws ${error.message.split('\n')[0] ?? ''}`);
  });
  page.on('request', (request) => {
    const { hostname, protocol } = new URL(request.url());
    const isOfThePage = !protocol.startsWith('http') || hostname === 'localhost';
    if (!isOfThePage && /^(?:font|stylesheet)$/u.test(request.resourceType()))
      wrong.push(`loads its ${request.resourceType()} from ${hostname}, which the walk blocks`);
  });
  await page.addInitScript(COUNT_READS);
  await page.addInitScript(MEASURE_SCREEN);
  await page.addInitScript((kept) => {
    if (sessionStorage.getItem('walk-kept') !== null) return;
    sessionStorage.setItem('walk-kept', '1');
    for (const [name, value] of Object.entries(kept)) localStorage.setItem(name, value);
  }, visit.device);
  await page.addInitScript(`${START_CLOCK_AT}(${String(Date.parse(visit.now))})`);
  await watchConnections(page, opened);
  await page.goto(`${server.url}${visit.address}`);
  await settle(page);
  await takeSteps(page, visit.steps);
  const readPath = (address: string): string => new URL(address, server.url).pathname;
  if (readPath(page.url()) !== readPath(visit.landsOn))
    wrong.push(`opened ${readPath(page.url())} instead of ${readPath(visit.landsOn)}`);
  wrong.push(...(await listLoadingFaults(page, opened)));
  if (!visit.isFailed) wrong.push(...(await listFailures(page, opened)));
  if (visit.shows !== null) {
    const isShown = await page
      .locator(visit.shows)
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: STEP_TIMEOUT_MS })
      .then(
        () => true,
        () => false,
      );
    if (isShown) await settle(page);
    else wrong.push(`does not show ${visit.shows}`);
  }
  for (const condition of opened.isTypedOnly ? [] : visit.conditions) {
    if (condition === 'banner' && walk.banner !== undefined) {
      await takeSteps(page, walk.banner.steps);
      if (await page.locator(walk.banner.shows).first().isVisible())
        walked.bannersSeen.add(visit.name);
    }
    if (condition === 'offline') await page.context().setOffline(true);
    if (condition !== 'plain') await settle(page);
    await measure(page, opened, condition);
  }
  isTyping = true;
  await measureTypedValues(page, opened);
}

async function measureTypedValues(page: Page, opened: OpenedVisit): Promise<void> {
  const { visit, sizes, shots, walked } = opened;
  const [phone] = sizes;
  if (phone === undefined || phone.width >= PHONE_WIDTH_LIMIT) return;
  const { width, height } = phone;
  await page.context().setOffline(false);
  await page.route('**/api/**', async (route) => route.abort());
  await page.setViewportSize({ width, height });
  await settle(page);
  const defects = await page.evaluate<readonly TypedValueDefect[]>(TYPED_VALUE_SCAN);
  const { name: screen, data } = visit;
  const size = `${String(width)}x${String(height)}`;
  walked.found.push(
    ...defects.map((defect) => ({ ...defect, screen, size, data, condition: 'plain' as const })),
  );
  if (defects.length > 0) await shoot(page, shots, [screen, data, 'typed', size]);
}

function describeUnanswered({ unanswered }: AnswerServer): readonly string[] {
  return [...unanswered].map((request) => `asks ${request}, which has no answer`);
}

async function isDoneWithin(work: Promise<unknown>, limitMs: number): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<boolean>((resolve) => {
    timer = setTimeout(resolve, limitMs, false);
  });
  const done = work.then(
    () => true,
    () => false,
  );
  const isDone = await Promise.race([done, limit]);
  clearTimeout(timer);
  return isDone;
}

async function walkOnce(browser: Browser, opened: OpenedVisit): Promise<void> {
  const { visit, server, sizes, shots, walked, wrong, visitLimitMs } = opened;
  const [first] = sizes;
  if (first === undefined) return;
  const { width, height } = first;
  const size = `${String(width)}x${String(height)}`;
  const context = await browser.newContext({
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    viewport: { width, height },
  });
  const page = await context.newPage();
  const walking = openVisit(page, opened).catch((error: unknown) => {
    wrong.push(describeFailure(error));
  });
  const isAnswering =
    (await isDoneWithin(walking, visitLimitMs)) &&
    (await isDoneWithin(page.evaluate('undefined'), STEP_TIMEOUT_MS));
  const faults = new Set([...(isAnswering ? wrong : [LEAVES]), ...describeUnanswered(server)]);
  const { name, data } = visit;
  const connected = isAnswering ? describeConnections(opened.connections, visit.isLive) : null;
  const described = [
    ...[...faults].map((measure) => ({ kind: 'did not open', element: name, measure })),
    ...(connected === null ? [] : [connected]),
  ];
  walked.found.push(
    ...described.map((defect) => ({
      ...defect,
      screen: name,
      size,
      data,
      condition: 'plain' as const,
    })),
  );
  if (isAnswering && faults.size > 0)
    await isDoneWithin(shoot(page, shots, [name, data, 'did not open', size]), STEP_TIMEOUT_MS);
  await isDoneWithin(context.close(), CLOSE_LIMIT_MS);
}

export async function walkScreens(options: WalkOptions): Promise<Readonly<Walked>> {
  const { folder, walk, visits, shots, loadingTexts } = options;
  const { visitLimitMs = VISIT_LIMIT_MS, isTypedOnly = false } = options;
  const walked: Walked = { found: [], bannersSeen: new Set(), measured: [] };
  const browser = await launchChromium([
    ...LAUNCH_ARGUMENTS,
    ...(walk.has3dDecorOnly === true ? [WITHOUT_3D] : []),
  ]);
  const groups = [
    SCREENS.filter(({ width }) => width < PHONE_WIDTH_LIMIT),
    ...(isTypedOnly ? [] : [SCREENS.filter(({ width }) => width >= PHONE_WIDTH_LIMIT)]),
  ];
  const queue = visits.flatMap((visit) => groups.map((sizes) => ({ visit, sizes })));
  const work = async (): Promise<void> => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const server = await startAnswerServer(folder, walk, next.visit);
      await walkOnce(browser, {
        ...next,
        walk,
        server,
        shots,
        loadingTexts,
        visitLimitMs,
        isTypedOnly,
        walked,
        wrong: [],
        connections: new Set(),
      });
      server.close();
    }
  };
  try {
    await Promise.all(Array.from({ length: cpus().length * PAGES_PER_CORE }, work));
  } finally {
    await browser.close();
  }
  return walked;
}
