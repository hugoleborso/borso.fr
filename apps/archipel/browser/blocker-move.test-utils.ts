import type { BlockerKind } from '@domain/sea/sea.types';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import { startMain, type ViewportSize } from './browser-table.test-utils';
import { useStage } from './table-stage.test-utils';

const SPOTS = '[data-board] g[role=button]';
const BUBBLE = '[data-testid=board-choice]';
const CHOSEN_TILE =
  '[data-tile-mark=chosen] > g > polygon:last-child, [data-tile-mark=chosen] > polygon:nth-of-type(2)';

async function measureEveryChoice(page: Page) {
  return await page.evaluate(
    async ({ spots, chosen, bubble }) => {
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const boxOf = (element: Element | null | undefined, outline = 0) => {
        if (element === null || element === undefined) throw new Error('nothing to measure');
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return {
          left: left - outline,
          right: right + outline,
          top: top - outline,
          bottom: bottom + outline,
        };
      };
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const press = async (key: string) => {
        document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        await new Promise((resolve) => {
          setTimeout(resolve);
        });
      };
      const choices = [];
      for (const index of document.querySelectorAll(spots).keys()) {
        document.querySelectorAll<SVGGElement>(spots)[index]?.focus();
        await press('Enter');
        for (const animation of document.querySelector(bubble)?.getAnimations() ?? []) {
          animation.finish();
        }
        const tile = [...document.querySelectorAll<SVGPolygonElement>(chosen)].at(-1);
        const outline =
          tile === undefined
            ? 0
            : (Number.parseFloat(getComputedStyle(tile).strokeWidth) *
                (tile.getScreenCTM()?.a ?? 0)) /
              2;
        const measured = {
          board: boxOf(document.querySelector('[data-board]')),
          tile: boxOf(tile, outline),
          box: boxOf(document.querySelector(bubble)),
        };
        await press('Escape');
        choices.push({ ...measured, isClosed: document.querySelector(bubble) === null });
      }
      return choices;
    },
    { spots: SPOTS, chosen: CHOSEN_TILE, bubble: BUBBLE },
  );
}

// @FollowsBlueprint test-exhaustive-domain
export function describeBlockerMoveOn(viewport: ViewportSize): void {
  describe(`the move of the robber or the pirate on a window of ${viewport.width} px`, () => {
    const openStage = useStage(viewport);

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
        const table = await openStage({ ...opening, phase: 'awaiting-decisions', pending });
        const spots = table.page.locator(SPOTS);
        const count = await spots.count();
        expect(count).toBeGreaterThan(0);
        const choices = await measureEveryChoice(table.page);
        expect(choices).toHaveLength(count);
        for (const { board, tile, box, isClosed } of choices) {
          expect(box.left).toBeGreaterThanOrEqual(board.left);
          expect(box.top).toBeGreaterThanOrEqual(board.top);
          expect(box.right).toBeLessThanOrEqual(board.right);
          expect(box.bottom).toBeLessThanOrEqual(board.bottom);
          const isApart =
            box.left >= tile.right ||
            box.right <= tile.left ||
            box.top >= tile.bottom ||
            box.bottom <= tile.top;
          expect(isApart).toBe(true);
          expect(isClosed).toBe(true);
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
}
