import { cpus } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { type Browser, chromium, type Page } from 'playwright';
import { SCREENS, SCROLL_SCAN } from '../hooks/checks/screen-fits.core';
import { startAnswerServer, type AnswerServer } from './answer-server';
import type { FoundDefect } from './defect-report.core';
import { LAYOUT_SCAN } from './layout-scan-script';
import type { LayoutDefect } from './layout-scan';
import type { Visit } from './screen-walk.core';
import type { Condition, ScreenWalk, WalkStep } from './screen-walk.types';

const STEP_TIMEOUT_MS = 10_000;
const SETTLED_AGAIN_MS = 200;
const PAGES_PER_CORE = 2;
const PHONE_WIDTH_LIMIT = 1000;
const LAUNCH_ARGUMENTS = [
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
];
const SETTLE = `(async (quietMs, limitMs) => {
  const deadline = performance.now() + limitMs;
  let changedAt = performance.now();
  const observer = new MutationObserver(() => { changedAt = performance.now(); });
  observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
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

const FIX_DATE = `((fixed) => {
  const RealDate = Date;
  window.Date = class extends RealDate {
    constructor(...parts) { super(...(parts.length === 0 ? [fixed] : parts)); }
    static now() { return fixed; }
  };
})`;

const LOADING = '[aria-busy=true], :text-matches("^(Chargement|Loading)(?! impossible)")';
const BLANK_TEST = `document.body.innerText.trim() === '' && document.querySelector('img,svg,canvas,video,input') === null`;

interface Walked {
  readonly found: FoundDefect[];
  readonly bannersSeen: Set<string>;
  readonly measured: string[];
}

interface OpenedVisit {
  readonly visit: Visit;
  readonly walk: ScreenWalk;
  readonly server: AnswerServer;
  readonly sizes: typeof SCREENS;
  readonly shots: string | null;
  readonly walked: Walked;
  readonly wrong: string[];
}

async function takeSteps(page: Page, steps: readonly WalkStep[]): Promise<void> {
  for (const step of steps) {
    if (typeof step === 'string') await page.locator(step).first().click();
    else if ('field' in step) await page.locator(step.field).first().fill(step.text);
    else if ('key' in step) await page.keyboard.press(step.key);
    else await page.evaluate(step.run);
    await settle(page);
  }
}

async function settle(page: Page, quietMs = 60, limitMs = 3000): Promise<void> {
  await page.evaluate(`${SETTLE}(${String(quietMs)}, ${String(limitMs)})`);
}

async function listLoadingFaults(page: Page, isLoading: boolean): Promise<readonly string[]> {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  const loading = page.locator(LOADING).filter({ visible: true }).first();
  for (;;) {
    const faults = [
      ...(!isLoading && (await loading.isVisible()) ? ['still loads'] : []),
      ...((await page.evaluate<boolean>(BLANK_TEST)) ? ['shows nothing'] : []),
    ];
    if (faults.length === 0 || Date.now() > deadline) return faults;
    await settle(page, SETTLED_AGAIN_MS);
  }
}

function describeFailure(error: unknown): string {
  const text = stripVTControlCharacters(String(error));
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

async function openVisit(page: Page, opened: OpenedVisit): Promise<void> {
  const { visit, walk, server, walked, wrong } = opened;
  page.setDefaultTimeout(STEP_TIMEOUT_MS);
  page.on('pageerror', (error) => wrong.push(`throws ${error.message.split('\n')[0] ?? ''}`));
  await page.addInitScript(COUNT_READS);
  await page.addInitScript(MEASURE_SCREEN);
  await page.addInitScript((kept) => {
    if (sessionStorage.getItem('walk-kept') !== null) return;
    sessionStorage.setItem('walk-kept', '1');
    for (const [name, value] of Object.entries(kept)) localStorage.setItem(name, value);
  }, visit.device);
  await page.addInitScript(`${FIX_DATE}(${String(Date.parse(visit.now))})`);
  if (walk.socket !== undefined) {
    const { path, greet, reply } = walk.socket;
    await page.routeWebSocket(
      (url) => url.pathname === path,
      (socket) => {
        for (const said of greet(visit.data, socket.url())) socket.send(JSON.stringify(said));
        socket.onMessage((message) => {
          for (const said of reply?.(String(message), visit.data) ?? [])
            socket.send(JSON.stringify(said));
        });
      },
    );
  }
  await page.goto(`${server.url}${visit.address}`);
  await settle(page);
  await takeSteps(page, visit.steps);
  const readPath = (address: string): string => new URL(address, server.url).pathname;
  if (readPath(page.url()) !== readPath(visit.landsOn))
    wrong.push(`opened ${readPath(page.url())} instead of ${readPath(visit.landsOn)}`);
  wrong.push(...(await listLoadingFaults(page, visit.isLoading)));
  if (!visit.isFailed)
    for (const selector of walk.wrongScreens)
      if (await page.locator(selector).first().isVisible()) wrong.push(`shows ${selector}`);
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
  for (const condition of visit.conditions) {
    if (condition === 'banner' && walk.banner !== undefined) {
      await takeSteps(page, walk.banner.steps);
      if (await page.locator(walk.banner.shows).first().isVisible())
        walked.bannersSeen.add(visit.name);
    }
    if (condition === 'offline') await page.context().setOffline(true);
    if (condition !== 'plain') await settle(page);
    await measure(page, opened, condition);
  }
}

function describeUnanswered({ unanswered }: AnswerServer): readonly string[] {
  return [...unanswered].map((request) => `asks ${request}, which has no answer`);
}

async function walkOnce(browser: Browser, opened: OpenedVisit): Promise<void> {
  const { visit, server, sizes, shots, walked, wrong } = opened;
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
  await openVisit(page, opened).catch((error: unknown) => wrong.push(describeFailure(error)));
  const faults = new Set([...wrong, ...describeUnanswered(server)]);
  const { name, data } = visit;
  for (const fault of faults)
    walked.found.push({
      kind: 'did not open',
      element: name,
      measure: fault,
      screen: name,
      size,
      data,
      condition: 'plain',
    });
  if (faults.size > 0) await shoot(page, shots, [name, data, 'did not open', size]);
  await context.close();
}

export async function walkScreens(options: {
  readonly folder: string;
  readonly walk: ScreenWalk;
  readonly visits: readonly Visit[];
  readonly shots: string | null;
}): Promise<Readonly<Walked>> {
  const { folder, walk, visits, shots } = options;
  const walked: Walked = { found: [], bannersSeen: new Set(), measured: [] };
  const browser = await chromium.launch({ args: LAUNCH_ARGUMENTS });
  const groups = [
    SCREENS.filter(({ width }) => width < PHONE_WIDTH_LIMIT),
    SCREENS.filter(({ width }) => width >= PHONE_WIDTH_LIMIT),
  ];
  const queue = visits.flatMap((visit) => groups.map((sizes) => ({ visit, sizes })));
  const work = async (): Promise<void> => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const server = await startAnswerServer(folder, walk, next.visit);
      await walkOnce(browser, { ...next, walk, server, shots, walked, wrong: [] });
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
