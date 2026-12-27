import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';
import { type Browser, type BrowserContext, chromium, type Page } from 'playwright';
import { SCREENS, SCROLL_SCAN } from '../hooks/checks/screen-fits.core';
import { listSourceFiles } from '../source-files.adapter';
import { TEST_FILE_PATTERN } from '../test-file.core';
import { startAnswerServer, type AnswerServer } from './answer-server';
import { describeDefects, type FoundDefect } from './defect-report.core';
import { LAYOUT_SCAN } from './layout-scan-script';
import type { LayoutDefect } from './layout-scan';
import { listDeclaredRoutes, listRouteFaults, planVisits, type Visit } from './screen-walk.core';
import type { Condition, ScreenWalk, WalkStep } from './screen-walk.types';

const STEP_TIMEOUT_MS = 10_000;
const SHOWN_TIMEOUT_MS = 3000;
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
    try { return await ask(...request); } finally { setTimeout(() => { window.openReads -= 1; }); }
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

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string' },
    shots: { type: 'string' },
    shard: { type: 'string', default: '1/1' },
    'skip-build': { type: 'boolean', default: false },
  },
});
const [app = ''] = positionals;
const walkFile = join('apps', app, 'test', 'screens', 'screen-walk.ts');
if (app === '' || !existsSync(join('apps', app))) {
  process.stderr.write(
    'usage: pnpm screens <app> [--only <pattern of a screen name>] [--shots <folder>] [--shard <n>/<count>] [--skip-build]\nOpens every screen of the application on the six sizes and prints what does not fit.\n',
  );
  process.exit(2);
}
if (!existsSync(walkFile)) {
  process.stderr.write(`${app} has no ${walkFile}, so nothing says which screens to open\n`);
  process.exit(1);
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

function describeFailure(error: unknown): string {
  const text = stripVTControlCharacters(String(error));
  const awaited = /waiting for (.*)/u.exec(text)?.[1];
  return awaited === undefined ? (text.split('\n')[0] ?? text) : `finds no ${awaited}`;
}

const shots = options.shots === undefined ? null : resolve(options.shots);
if (shots !== null) mkdirSync(shots, { recursive: true });
const found: FoundDefect[] = [];
const measures: string[] = [];
const bannersSeen = new Set<string>();

interface ScreenScan {
  readonly scrolls: readonly string[];
  readonly layout: readonly LayoutDefect[];
}

async function measure(page: Page, visit: Visit, condition: Condition, sizes: typeof SCREENS) {
  for (const { width, height, fits } of sizes) {
    await page.setViewportSize({ width, height });
    const size = `${String(width)}x${String(height)}`;
    const { scrolls, layout } = await page.evaluate<ScreenScan>(
      `window.measureScreen(${String(fits)})`,
    );
    measures.push(size);
    const defects = [
      ...scrolls.map((line) => {
        const [, element = line, rest = ''] =
          /^(.*) (scrolls (?:down|sideways): .*)$/su.exec(line) ?? [];
        return { kind: 'scrolls', element, measure: rest };
      }),
      ...layout,
    ];
    const { name: screen, data } = visit;
    found.push(...defects.map((defect) => ({ ...defect, screen, size, data, condition })));
    if (shots !== null && defects.length > 0) {
      const file = [visit.name, data, condition, size].join(' ').replaceAll(/[^\w]+/gu, '-');
      await page.screenshot({ path: join(shots, `${file}.png`) });
    }
  }
}

async function openVisit(
  context: BrowserContext,
  server: AnswerServer,
  walk: ScreenWalk,
  visit: Visit,
  sizes: typeof SCREENS,
): Promise<void> {
  const [first] = sizes;
  if (first === undefined) return;
  const page = await context.newPage();
  page.setDefaultTimeout(STEP_TIMEOUT_MS);
  const wrong: string[] = [];
  page.on('pageerror', (error) => wrong.push(`throws ${error.message.split('\n')[0] ?? ''}`));
  await page.addInitScript(COUNT_READS);
  await page.addInitScript(MEASURE_SCREEN);
  await page.addInitScript((kept) => {
    if (sessionStorage.getItem('walk-kept') !== null) return;
    sessionStorage.setItem('walk-kept', '1');
    for (const [name, value] of Object.entries(kept)) localStorage.setItem(name, value);
  }, visit.device);
  await page.clock.setFixedTime(new Date(visit.now));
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
  await page.setViewportSize({ width: first.width, height: first.height });
  await page.goto(`${server.url}${visit.address}`);
  await settle(page);
  await takeSteps(page, visit.steps);
  const readPath = (address: string): string => new URL(address, server.url).pathname;
  if (readPath(page.url()) !== readPath(visit.landsOn))
    wrong.push(`opened ${readPath(page.url())} instead of ${readPath(visit.landsOn)}`);
  for (const selector of walk.wrongScreens)
    if (await page.locator(selector).first().isVisible()) wrong.push(`shows ${selector}`);
  if (visit.shows !== null) {
    const isShown = await page
      .locator(visit.shows)
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: SHOWN_TIMEOUT_MS })
      .then(
        () => true,
        () => false,
      );
    if (isShown) await settle(page);
    else wrong.push(`does not show ${visit.shows}`);
  }
  wrong.push(...[...server.unanswered].map((request) => `asks ${request}, which has no answer`));
  for (const condition of visit.conditions) {
    if (condition === 'banner' && walk.banner !== undefined) {
      await takeSteps(page, walk.banner.steps);
      if (await page.locator(walk.banner.shows).first().isVisible()) bannersSeen.add(visit.name);
    }
    if (condition === 'offline') await context.setOffline(true);
    if (condition !== 'plain') await settle(page);
    await measure(page, visit, condition, sizes);
  }
  const { width, height } = first;
  for (const fault of new Set(wrong))
    found.push({
      kind: 'did not open',
      element: visit.name,
      measure: fault,
      screen: visit.name,
      size: `${String(width)}x${String(height)}`,
      data: visit.data,
      condition: 'plain',
    });
}

async function walkEveryScreen(walk: ScreenWalk, visits: readonly Visit[]): Promise<void> {
  const browser: Browser = await chromium.launch({ args: LAUNCH_ARGUMENTS });
  const groups = [
    SCREENS.filter(({ width }) => width < PHONE_WIDTH_LIMIT),
    SCREENS.filter(({ width }) => width >= PHONE_WIDTH_LIMIT),
  ];
  const queue = visits.flatMap((visit) => groups.map((sizes) => ({ visit, sizes })));
  const work = async (): Promise<void> => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const { visit, sizes } = next;
      const server = await startAnswerServer(join('apps', app, 'dist'), walk, visit);
      const context = await browser.newContext({
        locale: 'fr-FR',
        timezoneId: 'Europe/Paris',
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      await openVisit(context, server, walk, visit, sizes).catch((error: unknown) => {
        found.push({
          kind: 'did not open',
          element: visit.name,
          measure: describeFailure(error),
          screen: visit.name,
          size: `${String(sizes[0]?.width)}x${String(sizes[0]?.height)}`,
          data: visit.data,
          condition: 'plain',
        });
      });
      await context.close();
      server.close();
    }
  };
  try {
    await Promise.all(Array.from({ length: cpus().length * PAGES_PER_CORE }, work));
  } finally {
    await browser.close();
  }
}

if (!options['skip-build'])
  execFileSync('pnpm', ['--filter', `./apps/${app}`, 'run', 'build'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
if (!existsSync(join('apps', app, 'dist', 'index.html'))) {
  process.stderr.write(`${app} has no build to open, so run the command without --skip-build\n`);
  process.exit(1);
}
const { screenWalk }: { screenWalk: ScreenWalk } = await import(resolve(walkFile));
const declared = listDeclaredRoutes(
  listSourceFiles(join('apps', app, 'site', 'src'), '**/*.tsx')
    .filter((path) => !TEST_FILE_PATTERN.test(path))
    .map((path) => readFileSync(path, 'utf8')),
);
const named = new RegExp(options.only ?? '', 'u');
const [shard = 1, shards = 1] = options.shard.split('/').map(Number);
const visits = planVisits(screenWalk)
  .filter(({ name }) => named.test(name))
  .filter((_visit, index) => index % shards === shard - 1);
if (visits.length === 0) {
  process.stderr.write(`no screen of ${app} matches ${options.only ?? options.shard}\n`);
  process.exit(1);
}
const startedAt = Date.now();
await walkEveryScreen(screenWalk, visits);
const isBannerLost =
  screenWalk.banner !== undefined && options.only === undefined && bannersSeen.size === 0;
const lines = [
  ...listRouteFaults(declared, screenWalk),
  ...(isBannerLost ? ['the banner of the walk shows on no screen'] : []),
  ...describeDefects(found),
];
for (const line of lines) console.log(line);
const seconds = String(Math.round((Date.now() - startedAt) / 1000));
const screens = new Set(visits.map(({ name }) => name)).size;
console.log(
  `[screens] ${app}: ${lines.length === 0 ? 'no defect' : `${String(lines.length)} ${lines.length === 1 ? 'defect' : 'defects'}`} on ${String(screens)} screens and sheets, ${String(measures.length)} measures, ${seconds} s`,
);
if (lines.length > 0) process.exitCode = 1;
