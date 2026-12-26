import type { Browser } from 'playwright';
import type { ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchWithoutLiveSea, openTable, startSite } from './browser-table.test-utils';
import { listOutOfReach, openScreen, SCREENS } from './short-phone.test-utils';
import { startSeaAndCitiesOfSix } from './short-table.test-utils';

const WINDOWS = [
  { window: { width: 320, height: 568 }, leastBoard: { width: 300, height: 290 } },
  { window: { width: 667, height: 375 }, leastBoard: { width: 490, height: 220 } },
] as const;

const stage: { site: { server: ViteDevServer; address: string } | null; browser: Browser | null } =
  { site: null, browser: null };

function requireStage(): { address: string; browser: Browser } {
  if (stage.browser === null || stage.site === null) throw new Error('nothing is started');
  return { address: stage.site.address, browser: stage.browser };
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
describe.each(WINDOWS)(
  'a phone of $window.width by $window.height px',
  ({ window, leastBoard }) => {
    it.each(SCREENS)('brings every control of $name into view', async (screen) => {
      const { address, browser } = requireStage();
      const page = await openScreen(browser, address, screen, window);
      expect(await listOutOfReach(page)).toEqual([]);
      await page.context().close();
    });

    it('brings every control of the fullest table into view, around a board of a usable size', async () => {
      const { address, browser } = requireStage();
      const table = await openTable(browser, address, startSeaAndCitiesOfSix(), window);
      expect(await listOutOfReach(table.page)).toEqual([]);
      const board = await table.page.locator('[data-board]').boundingBox();
      expect(board?.width).toBeGreaterThanOrEqual(leastBoard.width);
      expect(board?.height).toBeGreaterThanOrEqual(leastBoard.height);
      await table.close();
    });
  },
);
