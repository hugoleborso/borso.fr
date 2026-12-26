import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchWithoutLiveSea, startSite } from './browser-table.test-utils';
import { measureFit, openScreen, type ScreenFit, SCREENS } from './short-phone.test-utils';

const PHONE_IN_SAFARI = { width: 375, height: 540 };
const PHONE = { width: 375, height: 667 };
const TALL_PHONE = { width: 375, height: 812 };
const COMPUTER = { width: 1280, height: 720 };
const TALL_COMPUTER = { width: 1280, height: 900 };
const FEWEST_ROWS = 2;
const SMALLEST_TEXT = 11;

const stage: { site: { server: ViteDevServer; address: string } | null; browser: Browser | null } =
  { site: null, browser: null };

function requireStage(): { address: string; browser: Browser } {
  if (stage.browser === null || stage.site === null) throw new Error('nothing is started');
  return { address: stage.site.address, browser: stage.browser };
}

const measured = new Map<string, ScreenFit>();

async function measureScreen(
  screen: (typeof SCREENS)[number],
  viewport: typeof PHONE,
): Promise<ScreenFit> {
  const key = `${screen.name} ${viewport.width} ${viewport.height}`;
  const known = measured.get(key);
  if (known !== undefined) return known;
  const { address, browser } = requireStage();
  const page = await openScreen(browser, address, screen, viewport);
  const fit = await measureFit(page);
  await page.context().close();
  measured.set(key, fit);
  return fit;
}

beforeAll(async () => {
  stage.site = await startSite();
  stage.browser = await launchWithoutLiveSea();
});

afterAll(async () => {
  await stage.browser?.close();
  await stage.site?.server.close();
});

// @FollowsBlueprint test-exhaustive-domain
describe.each(SCREENS)('$name, on the smallest phone in Safari', (screen) => {
  it('shows whole, with two rows or more of a list that scrolls', async () => {
    const { scrolling, fewestWholeRows, unreachable } = await measureScreen(
      screen,
      PHONE_IN_SAFARI,
    );
    expect(scrolling).toEqual([]);
    expect(fewestWholeRows).toBeGreaterThanOrEqual(FEWEST_ROWS);
    expect(unreachable).toEqual([]);
  });

  it('keeps every control at the size it has without the bars of Safari', async () => {
    const short = await measureScreen(screen, PHONE_IN_SAFARI);
    const { controls } = await measureScreen(screen, PHONE);
    expect(Object.keys(controls).length).toBeGreaterThan(0);
    expect(short.controls).toEqual(controls);
    expect(short.smallestText).toBeGreaterThanOrEqual(SMALLEST_TEXT);
  });

  it.each([
    { window: PHONE, taller: TALL_PHONE },
    { window: COMPUTER, taller: TALL_COMPUTER },
  ])('tightens nothing on a window of $window.height px', async ({ window, taller }) => {
    const { heights } = await measureScreen(screen, window);
    expect(heights.length).toBeGreaterThan(0);
    expect(heights).toEqual((await measureScreen(screen, taller)).heights);
  });
});
