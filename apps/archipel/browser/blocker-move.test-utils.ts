import type { BlockerKind } from '@domain/sea/sea.types';
import { describe, expect, it } from 'vitest';
import { measureEveryChoice, SPOTS } from './board-choice.test-utils';
import { startMain, type ViewportSize } from './browser-table.test-utils';
import { useStage } from './table-stage.test-utils';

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
          if (tile === null) throw new Error('no tile is chosen');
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
