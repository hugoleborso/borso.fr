import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { build } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { launchEngine } from '../../../scripts/browser/chromium.setup';
import { type AnswerServer, startAnswerServer } from '../../../scripts/screens/answer-server';
import { planVisits } from '../../../scripts/screens/screen-walk.core';
import { screenWalk } from '../test/screens/screen-walk';
import { readEngineName } from './band-phone.test-utils';

const SITE_CONFIG = fileURLToPath(new URL('../vite.config.ts', import.meta.url));
const PHONE = { width: 375, height: 682 } as const;
const SIDEWAYS = { width: PHONE.height, height: PHONE.width } as const;
const SHORT_AREA_OF_THE_REPORTED_LOSS = { offsetTop: 79, height: 430 } as const;
const PAST_THE_SETTLE_DELAY_MS = 600;
const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';
const SEARCH_FIELD = 'main input[type=search]';

interface ShownArea {
  readonly offsetTop: number;
  readonly height: number;
}

const BAR_ROW_HEIGHT = 56;
const KEYBOARD_HEIGHT = 300;
const BARS_IN_PLACE = {
  tabBarBottom: PHONE.height,
  actionsBottom: PHONE.height - BAR_ROW_HEIGHT,
} as const;
const WHOLE_SCREEN: ShownArea = { offsetTop: 0, height: PHONE.height };

function installMovableArea(whole: ShownArea): void {
  const { visualViewport } = window;
  if (visualViewport === null) throw new Error('the engine has no visual viewport');
  const shown = { ...whole };
  for (const name of ['offsetTop', 'height'] as const)
    Object.defineProperty(visualViewport, name, { configurable: true, get: () => shown[name] });
  const slidePageUnderTheGlassAsWebKitDoes = () => {
    const slide = shown.height < whole.height ? shown.offsetTop : 0;
    document.body.style.height = slide === 0 ? '' : `${whole.height}px`;
    document.body.style.transform = slide === 0 ? '' : `translateY(${-slide}px)`;
  };
  addEventListener('shown-area', (event) => {
    if (event instanceof CustomEvent) Object.assign(shown, event.detail);
    slidePageUnderTheGlassAsWebKitDoes();
    visualViewport.dispatchEvent(new Event('resize'));
  });
}

async function show(page: Page, area: ShownArea): Promise<void> {
  await page.evaluate(
    (detail) => void dispatchEvent(new CustomEvent('shown-area', { detail })),
    area,
  );
  await page.waitForTimeout(PAST_THE_SETTLE_DELAY_MS);
}

async function readSheetPadding(page: Page): Promise<string> {
  return await page
    .locator('[data-sheet]')
    .evaluate((sheet) => getComputedStyle(sheet).paddingBottom);
}

function readBars(page: Page) {
  return page.evaluate(() => {
    const bar = document.querySelector('[data-bottom-bar]');
    const actions = document.querySelector('[data-bottom-actions]');
    if (bar === null || actions === null) throw new Error('the page holds no bottom bars');
    return {
      tabBarBottom: bar.getBoundingClientRect().bottom,
      actionsBottom: actions.getBoundingClientRect().bottom,
    };
  });
}

// @FollowsBlueprint test-component-render
describe('the bottom bars of a phone', () => {
  let folder: string;
  let browser: Browser;
  let server: AnswerServer;
  let page: Page;

  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'pragma-bottom-bars-'));
    await build({
      configFile: SITE_CONFIG,
      logLevel: 'error',
      build: { outDir: folder, emptyOutDir: true },
    });
    browser = await launchEngine(readEngineName());
  }, 120_000);

  afterAll(async () => {
    await browser.close();
    await rm(folder, { recursive: true, force: true });
  });

  beforeEach(async () => {
    const visit = planVisits(screenWalk).find(({ name }) => name === '/catalog');
    if (visit === undefined) throw new Error('the walk opens no catalogue');
    server = await startAnswerServer(folder, screenWalk, visit);
    page = await browser.newPage({
      viewport: PHONE,
      isMobile: true,
      hasTouch: true,
      locale: 'fr-FR',
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    await page.addInitScript((kept) => {
      for (const [name, value] of Object.entries(kept)) localStorage.setItem(name, value);
    }, visit.device);
    await page.addInitScript(installMovableArea, WHOLE_SCREEN);
    await page.goto(`${server.url}${visit.address}`);
    await page.locator('[data-bottom-bar]').waitFor();
    await page.locator(SEARCH_FIELD).waitFor();
  });

  afterEach(async () => {
    await page.close();
    server.close();
  });

  it.each([
    ['a page slid by 79 px with no keyboard, as on 26 December', SHORT_AREA_OF_THE_REPORTED_LOSS],
    ['a page slid as far as 430 px let it', { offsetTop: 252, height: 430 }],
    ['a short area and a page not slid yet', { offsetTop: 0, height: 430 }],
    ['an area taller than the layout', { offsetTop: 0, height: PHONE.height + 191 }],
    ['a bounce past the top', { offsetTop: -64, height: PHONE.height }],
    ['a bounce past the bottom', { offsetTop: 38, height: PHONE.height }],
    ['a negative height', { offsetTop: 186, height: -136 }],
  ])('stay at the bottom of the screen under %s', async (_state, area) => {
    expect(await readBars(page)).toEqual(BARS_IN_PLACE);

    await show(page, area);

    expect(await readBars(page)).toEqual(BARS_IN_PLACE);
  });

  it('are hidden while a field is typed in, then come back at the bottom', async () => {
    const bars = page.locator('[data-bottom-bar], [data-bottom-actions]').filter({ visible: true });
    expect(await bars.count()).toBe(2);

    await page.locator(SEARCH_FIELD).focus();
    await show(page, { offsetTop: 0, height: PHONE.height - KEYBOARD_HEIGHT });
    expect(await bars.count()).toBe(0);

    await page.locator(SEARCH_FIELD).blur();
    await show(page, { offsetTop: 0, height: 430 });
    expect(await bars.count()).toBe(2);
    expect(await readBars(page)).toEqual(BARS_IN_PLACE);
  });

  it('stay in place when iOS puts the page back and still announces its slide', async () => {
    await show(page, SHORT_AREA_OF_THE_REPORTED_LOSS);
    expect(await readBars(page)).toEqual(BARS_IN_PLACE);

    await page.evaluate(async () => {
      document.body.style.transform = '';
      await new Promise(requestAnimationFrame);
    });

    expect(await readBars(page)).toEqual(BARS_IN_PLACE);
  });

  it('stay at the bottom after a return to the app that announces no true figure', async () => {
    await show(page, SHORT_AREA_OF_THE_REPORTED_LOSS);
    await page.evaluate(() => {
      dispatchEvent(new Event('pageshow'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(PAST_THE_SETTLE_DELAY_MS);

    expect(await readBars(page)).toEqual(BARS_IN_PLACE);
  });

  it('follow a rotation before and after the visible area is announced', async () => {
    const sideways = {
      tabBarBottom: SIDEWAYS.height,
      actionsBottom: SIDEWAYS.height - BAR_ROW_HEIGHT,
    };

    await page.setViewportSize(SIDEWAYS);
    expect(await readBars(page)).toEqual(sideways);
    await page.waitForTimeout(PAST_THE_SETTLE_DELAY_MS);
    expect(await readBars(page)).toEqual(sideways);

    await show(page, { offsetTop: 0, height: SIDEWAYS.height });
    expect(await readBars(page)).toEqual(sideways);
  });

  it('leave no blank under a sheet once the keyboard of an iPhone closes', async () => {
    await page.addInitScript((userAgent) => {
      Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
      Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
      Object.defineProperty(navigator, 'userAgent', { get: () => userAgent });
    }, IPHONE_USER_AGENT);
    await page.goto(`${server.url}/setlists`);
    await page.getByRole('button', { name: 'Nouvelle setlist' }).first().click();
    const field = page.locator('[data-sheet] input').first();

    await field.focus();
    await show(page, { offsetTop: 0, height: PHONE.height - KEYBOARD_HEIGHT });
    expect(await readSheetPadding(page)).toBe(`${KEYBOARD_HEIGHT}px`);

    await field.blur();
    await page.waitForTimeout(PAST_THE_SETTLE_DELAY_MS);
    await field.focus();
    expect(await readSheetPadding(page)).toBe('0px');
  });

  it('leave the header where iOS slid it while a field is typed in', async () => {
    const readTranslation = () =>
      page
        .locator(SEARCH_FIELD)
        .evaluate((field) => getComputedStyle(field.closest('.pinned') ?? field).translate);

    await page.locator(SEARCH_FIELD).focus();
    await show(page, SHORT_AREA_OF_THE_REPORTED_LOSS);
    expect(await readTranslation()).toBe('none');

    await page.locator(SEARCH_FIELD).blur();
    expect(await readTranslation()).toBe('0px 79px');
  });

  it('leave a dialog where iOS slid it while its field is typed in', async () => {
    await page.evaluate(() => {
      const dialog = document.createElement('dialog');
      dialog.append(document.createElement('input'), document.createElement('button'));
      document.body.append(dialog);
      dialog.showModal();
    });
    const readTranslation = () =>
      page.locator('dialog').evaluate((dialog) => getComputedStyle(dialog).translate);

    await page.locator('dialog input').focus();
    await show(page, SHORT_AREA_OF_THE_REPORTED_LOSS);
    expect(await readTranslation()).toBe('none');

    await page.locator('dialog button').focus();
    expect(await readTranslation()).toBe('0px 79px');
  });

  it('leave a sheet its whole height unless a field is typed in', async () => {
    await page.goto(`${server.url}/setlists`);
    await page.getByRole('button', { name: 'Nouvelle setlist' }).first().click();
    const field = page.locator('[data-sheet] input').first();
    const closeButton = page.locator('[data-sheet-close]');

    await closeButton.focus();
    await show(page, SHORT_AREA_OF_THE_REPORTED_LOSS);
    expect(await readSheetPadding(page)).toBe('0px');

    await field.focus();
    await show(page, { offsetTop: 0, height: PHONE.height - KEYBOARD_HEIGHT });
    expect(await readSheetPadding(page)).toBe(`${KEYBOARD_HEIGHT}px`);

    await closeButton.focus();
    expect(await readSheetPadding(page)).toBe('0px');
  });
});
