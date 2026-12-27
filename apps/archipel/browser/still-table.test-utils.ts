import type { GameSettings } from '@domain/game-settings.types';
import type { Page } from 'playwright';
import { describe, expect, it } from 'vitest';
import { playWalkedGame, walkGame } from './bot-walk.test-utils';
import type { ViewportSize } from './browser-table.test-utils';
import { type Excuse, listBoxChanges, photographPage } from './still-page.test-utils';
import { useStage } from './table-stage.test-utils';

const LINES_A_FAILURE_PRINTS = 40;
const WALK_LIMIT_MS = 300_000;
const PARTS_OF_EVERY_WALK = [
  'board-choice',
  'Menu',
  'Journal',
  'Mon siège',
  'Réagir',
  'Construire',
  'trade-tray',
  'trade-actions',
  'Défausse',
  'Voler une carte',
];

interface Walk {
  readonly settings: Partial<GameSettings>;
  readonly seed: number;
  readonly window: ViewportSize;
  readonly shows: readonly string[];
}

const WALKS = {
  'cities-phone': {
    settings: { expansions: ['sea', 'cities'], pointTarget: 10 },
    seed: 36,
    window: { width: 375, height: 540 },
    shows: [
      'barbarian-track',
      'offer-proposer',
      'Cartes progrès',
      'Choisir une pioche progrès',
      'Prendre une carte progrès',
      'Aqueduc, choisis une ressource',
      'Donner des cartes',
    ],
  },
  'rush-phone': {
    settings: { mode: 'rush', pointTarget: 8 },
    seed: 99,
    window: { width: 375, height: 667 },
    shows: ['rush-offer', 'action-tally', 'blocker-mover', 'Cartes de développement'],
  },
  'cities-desktop': {
    settings: { expansions: ['cities'], pointTarget: 9 },
    seed: 96,
    window: { width: 1440, height: 900 },
    shows: [
      'barbarian-track',
      'offer-proposer',
      'Cartes progrès',
      'Aqueduc, choisis une ressource',
    ],
  },
} satisfies Record<string, Walk>;

type WalkName = keyof typeof WALKS;

interface TableExcuse extends Excuse {
  readonly shownBy: readonly WalkName[];
}

const EXCUSES: readonly TableExcuse[] = [
  {
    selector: 'button[data-seat] *',
    upTo: 4.3,
    reason: 'to fix: the points and the cards of a seat in the row slide when a number widens',
    shownBy: ['cities-phone', 'rush-phone'],
  },
  {
    selector: 'button[data-seat] *',
    upTo: 9.1,
    reason: 'to fix: the points and the cards of a seat in the column slide when a number widens',
    shownBy: ['cities-desktop'],
  },
  {
    selector: 'button[data-seat], button[data-seat] *',
    upTo: 119.6,
    reason: 'to decide: the seat that plays widens to show its name and pushes the others',
    shownBy: ['cities-phone', 'rush-phone'],
  },
  {
    selector: '[data-seat-detail] svg',
    upTo: 4.8,
    reason: 'to fix: the icons of a seat detail are centred with their number, so two seats differ',
    shownBy: ['cities-phone', 'rush-phone', 'cities-desktop'],
  },
  {
    selector: '[data-testid=main-action] *',
    upTo: 16.4,
    reason: 'to fix: the main button is as wide as its label, so its icon slides with the label',
    shownBy: ['cities-phone', 'rush-phone', 'cities-desktop'],
  },
  {
    selector: '[data-testid=action-row] > *, [data-testid=log-button] > svg',
    upTo: 176.6,
    reason: 'to fix: a button of the action row that comes, leaves or widens pushes the others',
    shownBy: ['cities-phone', 'rush-phone', 'cities-desktop'],
  },
  {
    selector: '[data-testid=log-button] > :not(svg) *',
    upTo: 144.1,
    reason: 'the log button shows another line, and each line places its own name and cards',
    shownBy: ['cities-phone'],
  },
  {
    selector: '[aria-label=Journal] > *',
    upTo: 400.3,
    reason: 'to fix: the tabs of the log follow the height of the list a tab shows',
    shownBy: ['cities-phone', 'rush-phone'],
  },
  {
    selector: '[aria-label="Cartes de développement"] p',
    upTo: 20,
    reason: 'to fix: the reason a card is refused follows the length of its description',
    shownBy: ['rush-phone'],
  },
  {
    selector: '[aria-label=Défausse] *',
    upTo: 4.1,
    reason: 'to fix: a picked card is not as wide as the empty place it fills, so its row slides',
    shownBy: ['cities-phone', 'rush-phone', 'cities-desktop'],
  },
  {
    selector: '[aria-label=Défausse] *',
    upTo: 16,
    reason: 'to fix: the first card picked in the discard sheet raises the sheet',
    shownBy: ['cities-desktop'],
  },
  {
    selector: '[data-testid=barbarian-track] *',
    upTo: 3.4,
    reason: 'to fix: the barbarian track slides when the strength or the defense widens',
    shownBy: ['cities-phone', 'cities-desktop'],
  },
  {
    selector: '[data-testid=barbarian-track] > :first-child > *',
    upTo: 14.1,
    reason: 'to fix: the ship is wider than the dot it replaces and pushes the others',
    shownBy: ['cities-phone'],
  },
  {
    selector: '[data-testid=trade-actions] > *',
    upTo: 32.5,
    reason: 'to fix: the send button narrows when the bank button shows its rate',
    shownBy: ['cities-phone', 'rush-phone', 'cities-desktop'],
  },
  {
    selector: '[data-testid=trade-tray] [role=group] *',
    upTo: 261,
    reason: 'to fix: the tray of an offer and the tray of the counter to it are laid out apart',
    shownBy: ['cities-phone', 'cities-desktop'],
  },
  {
    selector: '[data-testid=board-choice]',
    upTo: 71.2,
    reason: 'the bubble of a choice stands beside the spot the player pressed',
    shownBy: ['cities-phone', 'cities-desktop'],
  },
];

async function readScreen(page: Page) {
  return await page.evaluate(() => ({
    scrolled: {
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    },
    parts: [...document.querySelectorAll('[role=dialog], [data-testid]')].map(
      (part) => part.getAttribute('data-testid') ?? part.getAttribute('aria-label') ?? '',
    ),
  }));
}

const writeBox = (box: readonly number[]) => box.map((side) => side.toFixed(1)).join(' ');

// @FollowsBlueprint test-still-page
export function describeStillTable(name: WalkName): void {
  const { settings, seed, window, shows }: Walk = WALKS[name];
  const excuses = EXCUSES.filter(({ shownBy }) => shownBy.includes(name));

  describe(`the table, through every move and every control of the ${name} walk`, () => {
    const openStage = useStage(window);

    it('moves and resizes nothing but what changed', { timeout: WALK_LIMIT_MS }, async () => {
      const steps = playWalkedGame({ settings, seed });
      const [opening] = steps;
      if (opening === undefined) throw new Error('the game has no move');
      const table = await openStage(opening.state);
      const shown = new Set<string>();
      const used = new Set<string>();
      const broken: string[] = [];
      let before = await photographPage(table.page);
      await walkGame(table, steps, async (moment) => {
        const after = await photographPage(table.page);
        for (const { part, from, to, excuse } of await listBoxChanges(before, after, excuses)) {
          if (excuse === null) {
            broken.push(`${moment}: ${part}, ${writeBox(from)} -> ${writeBox(to)}`);
          } else {
            used.add(excuse);
          }
        }
        await before.dispose();
        before = after;
        const { scrolled, parts } = await readScreen(table.page);
        if (scrolled.width !== window.width || scrolled.height !== window.height) {
          broken.push(`${moment}: the page scrolls, ${scrolled.width} by ${scrolled.height}`);
        }
        for (const part of parts) shown.add(part);
      });
      await table.close();
      const unused = excuses.map(({ reason }) => reason).filter((reason) => !used.has(reason));
      expect(broken.slice(0, LINES_A_FAILURE_PRINTS)).toEqual([]);
      expect([...shown]).toEqual(expect.arrayContaining([...PARTS_OF_EVERY_WALK, ...shows]));
      expect(unused, 'remove the excuses that no longer happen').toEqual([]);
    });
  });
}
