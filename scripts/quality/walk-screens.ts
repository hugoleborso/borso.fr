#!/usr/bin/env tsx
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { type Browser, type BrowserContext, chromium, type Page, type Request } from 'playwright';
import {
  PHONE_SIZE,
  SCREEN_SIZES,
  type ScreenSize,
} from '../../packages/shared/interface/screen-sizes.core';
import { measureScrolling } from '../../packages/shared/interface/scroll-measure.core';
import { listScrollFaults } from '../../packages/shared/interface/scroll-verdict.core';
import type { ScreenWalk, WalkStep } from '../../packages/shared/interface/screen-walk.types';
import { listSourceFiles } from '../source-files.adapter';
import { TEST_FILE_PATTERN } from '../test-file.core';
import {
  describeWalkFault,
  findLinkedId,
  listDeclaredRoutes,
  listRouteFaults,
  planVisits,
  stretchAnswerText,
  type Visit,
  WALKED_TEXTS,
  type WalkedText,
} from './screen-walk.core';

const PAGES_AT_ONCE = 4;
const STEP_TIMEOUT_MILLISECONDS = 5000;
const QUIET_TIMEOUT_MILLISECONDS = 4000;
const SETTLE_MILLISECONDS = 300;
const MILLISECONDS_PER_SECOND = 1000;
const SERVER_LABEL = 'screen-walk';
const OPEN_SHEET = '[role=dialog]:visible, [role=alertdialog]:visible, dialog[open]:visible';
const LAUNCH_ARGUMENTS = [
  '--use-gl=swiftshader',
  '--enable-unsafe-swiftshader',
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
];
const stretchFetchedAnswers = (batchPath: string | undefined): string => `
  const fetchAnswer = window.fetch.bind(window);
  window.fetch = async (...request) => {
    const sent = new Request(...request);
    const answer = await fetchAnswer(sent.clone());
    const { method, url } = sent;
    const isBatch = new URL(url).pathname === ${JSON.stringify(batchPath ?? null)};
    if (!(method === 'GET' || isBatch) || !(answer.headers.get('content-type') ?? '').includes('json')) return answer;
    const { status, statusText, headers } = answer;
    return new Response(await window.stretchAnswer(await answer.text(), isBatch), { status, statusText, headers });
  };`;
const KEEP_FUNCTION_NAMES = 'globalThis.__name ??= (named) => named;';
const MEASURE = `(() => { ${KEEP_FUNCTION_NAMES} return (${measureScrolling.toString()})(window); })()`;

type StoredSession = Awaited<ReturnType<BrowserContext['storageState']>>;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: 'string' },
    width: { type: 'string' },
    timings: { type: 'string' },
    only: { type: 'string' },
  },
});
const [slug = ''] = positionals;
const givenUrl = options.url;
const sizes = SCREEN_SIZES.filter(
  ({ width }) => options.width === undefined || String(width) === options.width,
);
if (slug === '' || sizes.length === 0) {
  process.stderr.write(
    `usage: pnpm exec tsx scripts/quality/walk-screens.ts <app> [--url <url>] [--width ${SCREEN_SIZES.map(({ width }) => String(width)).join('|')}] [--only <name pattern>] [--timings <file>]\n`,
  );
  process.exit(2);
}

async function readWalk(): Promise<ScreenWalk> {
  const file = join('apps', slug, 'test', 'screen-walk.ts');
  if (!existsSync(file)) {
    process.stderr.write(
      `[screens] ${slug} has no ${file}, so nothing says which screens to open\n`,
    );
    process.exit(1);
  }
  const module: { screenWalk: ScreenWalk } = await import(`../../${file}`);
  return module.screenWalk;
}

function runServer(action: 'start' | 'stop'): string {
  return execFileSync('bash', ['scripts/dev-server.sh', action, slug, '--as', SERVER_LABEL], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}

const timings: { name: string; width: number; texts: WalkedText; milliseconds: number }[] = [];
const openRequests = new WeakMap<Page, Set<Request>>();

function followRequests(page: Page): void {
  const open = new Set<Request>();
  openRequests.set(page, open);
  page.on('request', (request) => open.add(request));
  page.on('requestfinished', (request) => open.delete(request));
  page.on('requestfailed', (request) => open.delete(request));
}

async function settle(page: Page): Promise<void> {
  const deadline = Date.now() + QUIET_TIMEOUT_MILLISECONDS;
  const isAnswered = (): boolean => (openRequests.get(page)?.size ?? 0) === 0;
  do await page.waitForTimeout(SETTLE_MILLISECONDS);
  while (!isAnswered() && Date.now() < deadline);
  await page.evaluate('document.fonts.ready.then(() => undefined)');
}

async function takeSteps(page: Page, steps: readonly WalkStep[]): Promise<void> {
  for (const step of steps) {
    if (typeof step === 'string') await page.locator(step).first().click();
    else if ('address' in step) {
      await settle(page);
      await page.goto(step.address);
    } else await page.locator(step.field).first().fill(step.text);
  }
}

function describeContext(size: ScreenSize) {
  return { baseURL: url, viewport: size, locale: 'fr-FR', reducedMotion: 'reduce' } as const;
}

async function openPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  page.setDefaultTimeout(STEP_TIMEOUT_MILLISECONDS);
  followRequests(page);
  return page;
}

async function holdPasskeys(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('WebAuthn.enable');
  await session.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

async function signIn(browser: Browser, walk: ScreenWalk): Promise<StoredSession> {
  const context = await browser.newContext(describeContext(PHONE_SIZE));
  const page = await openPage(context);
  if (walk.signIn !== undefined) {
    await holdPasskeys(page);
    await page.goto(walk.signIn.path);
    await takeSteps(page, walk.signIn.steps);
    await settle(page);
  }
  const state = await context.storageState();
  await context.close();
  return state;
}

async function readIds(
  browser: Browser,
  walk: ScreenWalk,
  state: StoredSession,
  declared: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const context = await browser.newContext({
    ...describeContext(PHONE_SIZE),
    storageState: state,
  });
  const page = await openPage(context);
  const ids = new Map<string, string>();
  for (const [name, linked] of Object.entries(walk.ids ?? {})) {
    await page.goto(linked.on);
    await settle(page);
    const addresses = await page
      .locator(`${linked.within ?? ''} a[href]`)
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    const id = findLinkedId(linked.route, addresses, declared);
    if (id === null) throw new Error(`no link to ${linked.route} on ${linked.on}, for ${name}`);
    ids.set(name, id);
  }
  await context.close();
  return ids;
}

async function stretchAnswers(
  context: BrowserContext,
  { longTexts, readBatchPath }: ScreenWalk,
): Promise<void> {
  await context.exposeFunction('stretchAnswer', (answer: string, isBatch: boolean) =>
    stretchAnswerText(answer, isBatch, longTexts),
  );
  await context.addInitScript(stretchFetchedAnswers(readBatchPath));
}

async function listVisitFaults(page: Page, visit: Visit, walk: ScreenWalk): Promise<string[]> {
  await page.goto(visit.path);
  await settle(page);
  const wrong: string[] = [];
  const arrived = new URL(page.url()).pathname;
  const expected = new URL(visit.path, url).pathname;
  if (arrived !== expected) wrong.push(`opened ${arrived} instead of ${expected}`);
  await takeSteps(page, visit.steps);
  if (visit.steps.length > 0) await settle(page);
  for (const selector of walk.wrongScreens)
    if (await page.locator(selector).first().isVisible())
      wrong.push(`shows ${selector}, which is not the screen`);
  const awaited = visit.isSheet ? OPEN_SHEET : visit.shows;
  if (awaited !== null && !(await page.locator(awaited).first().isVisible()))
    wrong.push(`does not show ${awaited}`);
  return [
    ...wrong,
    ...listScrollFaults(await page.evaluate<ReturnType<typeof measureScrolling>>(MEASURE), true),
  ];
}

async function walkOnce(
  browser: Browser,
  walk: ScreenWalk,
  state: StoredSession,
  visits: readonly Visit[],
  size: ScreenSize,
  texts: WalkedText,
): Promise<readonly string[]> {
  const queue = [...visits];
  const faults: string[] = [];
  const contexts = {
    signedIn: await browser.newContext({ ...describeContext(size), storageState: state }),
    signedOut: await browser.newContext(describeContext(size)),
  };
  if (texts === 'long')
    for (const context of Object.values(contexts)) await stretchAnswers(context, walk);
  const visitUntilDone = async (): Promise<void> => {
    for (let visit = queue.shift(); visit !== undefined; visit = queue.shift()) {
      const openedAt = performance.now();
      const page = await openPage(visit.isSignedOut ? contexts.signedOut : contexts.signedIn);
      const found = await listVisitFaults(page, visit, walk).catch((error: unknown) => [
        `could not be opened: ${String(error).split('\n').slice(0, 3).join(' ')}`,
      ]);
      for (const fault of found) faults.push(describeWalkFault(slug, visit, size, texts, fault));
      await page.close();
      const milliseconds = Math.round(performance.now() - openedAt);
      timings.push({ name: visit.name, width: size.width, texts, milliseconds });
    }
  };
  await Promise.all(Array.from({ length: PAGES_AT_ONCE }, visitUntilDone));
  for (const context of Object.values(contexts)) await context.close();
  return faults;
}

async function walkEveryScreen(walk: ScreenWalk, declared: readonly string[]) {
  const browser = await chromium.launch({ args: LAUNCH_ARGUMENTS });
  try {
    const state = await signIn(browser, walk);
    const named = new RegExp(options.only ?? '', 'u');
    const visits = planVisits(walk, await readIds(browser, walk, state, declared)).filter(
      ({ name }) => named.test(name),
    );
    const faults: string[] = [];
    for (const texts of WALKED_TEXTS)
      for (const size of sizes)
        faults.push(...(await walkOnce(browser, walk, state, visits, size, texts)));
    return { faults, visitCount: visits.length };
  } finally {
    await browser.close();
  }
}

const walk = await readWalk();
const declared = listDeclaredRoutes(
  listSourceFiles(join('apps', slug, 'site', 'src'), '**/*.tsx')
    .filter((path) => !TEST_FILE_PATTERN.test(path))
    .map((path) => readFileSync(path, 'utf8')),
);
const routeFaults = listRouteFaults(declared, walk).map((fault) => `${slug}: ${fault}`);
const url = givenUrl ?? runServer('start');
const startedAt = Date.now();
try {
  const { faults, visitCount } = await walkEveryScreen(walk, declared);
  const seconds = Math.round((Date.now() - startedAt) / MILLISECONDS_PER_SECOND);
  const all = [...routeFaults, ...faults];
  for (const fault of all) process.stderr.write(`[screens] ${fault}\n`);
  console.log(
    `[screens] ${slug}: ${String(visitCount)} screens and sheets, ${String(sizes.length)} sizes, seeded and long texts, ${String(all.length)} faults, ${String(seconds)} s`,
  );
  if (options.timings !== undefined) writeFileSync(options.timings, JSON.stringify(timings));
  if (all.length > 0) {
    process.stderr.write(
      'Only a component marked data-scrolls scrolls (docs/standards/05-frontend-architecture.md, *Product invariants*).\n',
    );
    process.exitCode = 1;
  }
} finally {
  if (givenUrl === undefined) runServer('stop');
}
