import type { BlockerKind } from '@domain/sea/sea.types';
import { describe, expect, it } from 'vitest';
import {
  launchStage,
  openTable,
  startMain,
  TABLE_WINDOWS,
  waitUntilStill,
} from './browser-table.test-utils';

const CHOSEN_TILE =
  '[data-tile-mark=chosen] > g > polygon:last-child, [data-tile-mark=chosen] > polygon:nth-of-type(2)';

const requireStage = launchStage();

// @FollowsBlueprint test-exhaustive-domain
describe.each(TABLE_WINDOWS)('what the table holds on a window of $width px', (viewport) => {
  it.each([
    { name: 'base', blockers: ['blocker'] },
    { name: 'large', blockers: ['blocker'] },
    { name: 'base-sea', blockers: ['blocker', 'pirate'] },
    { name: 'large-sea', blockers: ['blocker', 'pirate'] },
  ] as const)(
    'asks for the move of the robber or the pirate beside its tile, in a $name game',
    async ({ name, blockers }) => {
      const owed: readonly BlockerKind[] = blockers;
      const pending = [{ kind: 'move-blocker', seat: 0, blockers: owed }] as const;
      const opening = startMain(name, 0);
      const { address, browser } = requireStage();
      const asked = { ...opening, phase: 'awaiting-decisions', pending } as const;
      const table = await openTable(browser, address, asked, viewport);
      const spots = table.page.locator('[data-board] g[role=button]');
      const bubble = table.page.locator('[data-testid=board-choice]');
      const count = await spots.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        await spots.nth(index).press('Enter');
        await bubble.waitFor();
        await waitUntilStill(table.page);
        const [board, tile, box] = await Promise.all([
          table.page.locator('[data-board]').boundingBox(),
          table.page.locator(CHOSEN_TILE).last().boundingBox(),
          bubble.boundingBox(),
        ]);
        if (board === null || tile === null || box === null) throw new Error('nothing to measure');
        expect(box.x).toBeGreaterThanOrEqual(board.x);
        expect(box.y).toBeGreaterThanOrEqual(board.y);
        expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width);
        expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height);
        const isApart =
          box.x >= tile.x + tile.width ||
          box.x + box.width <= tile.x ||
          box.y >= tile.y + tile.height ||
          box.y + box.height <= tile.y;
        expect(isApart).toBe(true);
        await table.page.keyboard.press('Escape');
        await bubble.waitFor({ state: 'detached' });
      }
      expect(table.sent).toEqual([]);
      await spots.last().press('Enter');
      await table.page.keyboard.press('Tab');
      await table.page.keyboard.press('Enter');
      await expect.poll(() => table.sent.length).toBe(1);
      expect(table.sent[0]?.type).toBe('move-blocker');
      await table.close();
    },
  );
});
