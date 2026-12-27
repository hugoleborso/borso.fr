import type { DicePair } from '@domain/dice.types';
import type { GameState } from '@domain/game-state.types';
import { BOARD_FIXTURE_NAMES } from '@site/components/organisms/board-fixtures.core';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import { dealTo, startMain, type ViewportSize, waitUntilStill } from './browser-table.test-utils';
import {
  LONG_NAMED_SEAT,
  measureLogLine,
  measureStrip,
  startPausedRush,
  startWideDiscard,
  startWideRoll,
  WIDEST_DISCARD,
  WIDEST_ROLLS,
} from './narrow-parts.test-utils';
import { useStage } from './table-stage.test-utils';

const GAMES = ['base', 'cities'] as const;
const WIDE_TABLE_WIDTH = 1024;
const TOUCH_REACH = 21.5;
const ROLLS: readonly DicePair[] = [
  [2, 2],
  [3, 3],
  [4, 4],
  [4, 5],
  [5, 6],
];
const WIDEST_FACE_GAP = 8;
const LEAST_GAP = 5;
const LONGEST_CLOCK_SECONDS = 659;
const LEAST_PADDING = 4;
const MOST_OFF_CENTRE = 0.5;
const LEAST_CARD_SIZE = 10;
const LEAST_NAME_WIDTH = 40;

export function startClocked(name: (typeof GAMES)[number]): GameState {
  const opening = startMain(name, 0);
  const deadline = new Date(Date.now() + LONGEST_CLOCK_SECONDS * 1000).toISOString();
  const eventDie = name === 'cities' ? 'trade' : null;
  const roll = { dice: [4, 4], eventDie, revision: opening.revision, roller: 0 } as const;
  return {
    ...opening,
    settings: { ...opening.settings, turnTimerSeconds: 600 },
    deadlines: [{ kind: 'turn-timer', seat: 0, at: deadline }],
    diceHistory: [...opening.diceHistory, roll],
  };
}

async function measureWidestFaceGap(page: Page): Promise<number> {
  return await page.evaluate(() => {
    const gains = [...document.querySelectorAll('[data-testid=log-button] [data-testid=log-gain]')];
    const gaps = gains.flatMap((gain) => {
      const [seat, card] = gain.children;
      const face = seat?.matches('[data-card]') === false ? seat.firstElementChild : null;
      if (face === null || card === undefined) return [];
      return [card.getBoundingClientRect().left - face.getBoundingClientRect().right];
    });
    return Math.max(0, ...gaps);
  });
}

// @FollowsBlueprint test-exhaustive-domain
export function describeDraftOn(viewport: ViewportSize): void {
  describe(`a draft on a window of ${viewport.width} x ${viewport.height} px`, () => {
    const openStage = useStage(viewport);

    it.each(GAMES)('writes its three actions whole, in a %s game', async (name) => {
      const table = await openStage(startMain(name, 0));
      await table.page.locator('[data-testid=hand] [data-card=wood]').first().click();
      await waitUntilStill(table.page);
      const cut = await table.page.evaluate(() =>
        [...document.querySelectorAll('[data-testid=trade-actions] button')].map(
          (button) => button.scrollWidth > button.clientWidth,
        ),
      );
      expect(cut).toEqual([false, false, false]);
      await table.close();
    });
  });
}

export function describeLogLineOn(viewport: ViewportSize): void {
  describe(`the latest line of the log on a window of ${viewport.width} by ${viewport.height} px`, () => {
    const openStage = useStage(viewport);

    it.each(BOARD_FIXTURE_NAMES)(
      'shows the whole log line of every roll of a %s game',
      async (name) => {
        const table = await openStage(dealTo(startMain(name, 1), {}));
        const shapes = table.page.locator('[data-testid=log-button][data-shape=wide]');
        expect(await shapes.count()).toBe(viewport.width >= WIDE_TABLE_WIDTH ? 0 : 1);
        const gains: number[] = [];
        const gaps: number[] = [];
        for (const dice of ROLLS) {
          const { turn, revision, ...rest } = table.read();
          if (turn === null) throw new Error('nobody plays');
          const opening = { ...turn, seat: 1, hasRolled: false } as const;
          await table.show({ ...rest, phase: 'roll', turn: opening, revision: revision + 1 });
          await table.play(1, { type: 'roll' }, { dice, eventDie: 'trade', progressCards: [] });
          gains.push(await table.page.locator('[data-testid=log-gain]').count());
          gaps.push(await measureWidestFaceGap(table.page));
        }
        expect(Math.max(...gains)).toBeGreaterThan(0);
        expect(Math.max(...gaps)).toBeLessThanOrEqual(WIDEST_FACE_GAP);
        await table.close();
      },
    );
  });
}

export function describeWidestLogLineOn(viewport: ViewportSize): void {
  describe(`the widest latest line of the log on a window of ${viewport.width} by ${viewport.height} px`, () => {
    const openStage = useStage(viewport);

    it.each(WIDEST_ROLLS)('holds a roll of $name inside its pill', async (roll) => {
      const table = await openStage(startWideRoll(roll));
      const { dice, cards } = roll;
      const outcome = { dice, eventDie: 'trade', progressCards: [] } as const;
      await table.play(LONG_NAMED_SEAT, { type: 'roll' }, outcome);
      const line = await measureLogLine(table.page);
      expect(line).toMatchObject({ cards, faces: 5 });
      expect(line.leastCard).toBeGreaterThanOrEqual(LEAST_CARD_SIZE);
      expect(line.nameWidth).toBeGreaterThanOrEqual(LEAST_NAME_WIDTH);
      await table.close();
    });

    it('holds two cards of each kind put back inside its pill', async () => {
      const table = await openStage(startWideDiscard());
      await table.play(LONG_NAMED_SEAT, { type: 'discard', cards: WIDEST_DISCARD });
      const line = await measureLogLine(table.page);
      expect(line).toMatchObject({ cards: 16 });
      expect(line.leastCard).toBeGreaterThanOrEqual(LEAST_CARD_SIZE);
      await table.close();
    });
  });
}

export function describeStripOn(viewport: ViewportSize): void {
  describe(`the strip above the board on a window of ${viewport.width} x ${viewport.height} px`, () => {
    const openStage = useStage(viewport);

    it.each([
      {
        name: 'the longest clock and two dice',
        start: () => startClocked('base'),
        count: 5,
        paused: 0,
      },
      {
        name: 'the longest clock and three dice',
        start: () => startClocked('cities'),
        count: 6,
        paused: 0,
      },
      {
        name: 'the pause of a rush and two dice',
        start: () => startPausedRush('base'),
        count: 5,
        paused: 3,
      },
      {
        name: 'the pause of a rush and three dice',
        start: () => startPausedRush('cities'),
        count: 6,
        paused: 3,
      },
    ])(
      'gives each button a touch area of 44 px and holds every part apart, the pause at mid-height, with $name',
      async ({ start, count, paused }) => {
        const table = await openStage(start());
        const strip = table.page.locator('[data-testid=board-top-strip]');
        const buttons = strip.locator('button');
        expect(await buttons.count()).toBe(2);
        const missed = await buttons.evaluateAll(
          (all, reach) =>
            all.flatMap((button) => {
              const { left, top, width, height } = button.getBoundingClientRect();
              const [x, y] = [left + width / 2, top + height / 2];
              const edges = [
                [x - reach, y],
                [x + reach, y],
                [x, y - reach],
                [x, y + reach],
              ] as const;
              return edges.filter(([across, down]) => {
                const hit = document.elementFromPoint(across, down);
                return hit === null || !button.contains(hit);
              });
            }),
          TOUCH_REACH,
        );
        expect(missed).toEqual([]);
        const parts = await measureStrip(table.page);
        expect(parts.count).toBe(count);
        expect(parts.leastGap).toBeGreaterThanOrEqual(LEAST_GAP);
        expect(parts.leastPadding).toBeGreaterThanOrEqual(LEAST_PADDING);
        expect(parts.drawnInThePause).toBe(paused);
        expect(parts.farthestOffCentre).toBeLessThanOrEqual(MOST_OFF_CENTRE);
        expect(parts.roomAtTheRight).toBeGreaterThanOrEqual(0);
        await table.close();
      },
    );
  });
}
