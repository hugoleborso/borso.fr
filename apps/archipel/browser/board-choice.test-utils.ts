import type { Page } from 'playwright';

export const SPOTS = '[data-board] g[role=button]';
const BUBBLE = '[data-testid=board-choice]';
const CHOSEN_TILE =
  '[data-tile-mark=chosen] > g > polygon:last-child, [data-tile-mark=chosen] > polygon:nth-of-type(2)';

// @FollowsBlueprint test-fixtures-object-mother
export async function measureEveryChoice(page: Page) {
  return await page.evaluate(
    async ({ spots, chosen, bubble }) => {
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const boxOf = (element: Element | null, outline = 0) => {
        if (element === null) throw new Error('nothing to measure');
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return {
          left: left - outline,
          right: right + outline,
          top: top - outline,
          bottom: bottom + outline,
        };
      };
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const outlineOf = (tile: SVGPolygonElement) =>
        (Number.parseFloat(getComputedStyle(tile).strokeWidth) * (tile.getScreenCTM()?.a ?? 0)) / 2;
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
        const measured = {
          board: boxOf(document.querySelector('[data-board]')),
          tile: tile === undefined ? null : boxOf(tile, outlineOf(tile)),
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
