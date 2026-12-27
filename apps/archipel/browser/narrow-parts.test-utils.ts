import type { Resource, Terrain, TileId } from '@domain/board/board.types';
import { isLandTile, readNumberToken } from '@domain/board/coast.core';
import type { DicePair } from '@domain/dice.types';
import type { Expansion, SeatIndex } from '@domain/game-settings.types';
import type { Building, GameState } from '@domain/game-state.types';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import type { Page } from 'playwright';
import { dealTo, startRush } from './browser-table.test-utils';

export const LONG_NAMED_SEAT: SeatIndex = 3;
const CORNERS_OF_ONE_TILE = 3;
const OTHER_TOKEN = 8;
const CARD_ROUNDNESS = 0.3;
const FULL_BANK = {
  wood: 24,
  brick: 24,
  wheat: 24,
  wool: 24,
  ore: 24,
  paper: 12,
  cloth: 12,
  coin: 12,
};
export const WIDEST_DISCARD = {
  wood: 2,
  brick: 2,
  wheat: 2,
  wool: 2,
  ore: 2,
  paper: 2,
  cloth: 2,
  coin: 2,
} as const;

interface FedTile {
  readonly terrain: Resource;
  readonly seats: readonly [SeatIndex, SeatIndex, SeatIndex];
}

export interface WideRoll {
  readonly name: string;
  readonly expansions: readonly Expansion[];
  readonly dice: DicePair;
  readonly tiles: readonly FedTile[];
  readonly cards: number;
}

export const WIDEST_ROLLS: readonly WideRoll[] = [
  {
    name: 'six seats and two cards each side of every city, the most of a cities game',
    expansions: ['cities'],
    dice: [4, 6],
    tiles: [
      { terrain: 'wood', seats: [0, 1, 2] },
      { terrain: 'wool', seats: [3, 4, 5] },
      { terrain: 'ore', seats: [0, 2, 4] },
    ],
    cards: 18,
  },
  {
    name: 'the five tiles of one total, the most of a game of sea and cities',
    expansions: ['sea', 'cities'],
    dice: [4, 6],
    tiles: [
      { terrain: 'wood', seats: [3, 0, 1] },
      { terrain: 'wood', seats: [2, 4, 5] },
      { terrain: 'wool', seats: [0, 1, 2] },
      { terrain: 'wool', seats: [1, 4, 5] },
      { terrain: 'ore', seats: [0, 4, 5] },
    ],
    cards: 30,
  },
];

function pickApart<TItem>(
  items: readonly TItem[],
  count: number,
  isApart: (one: TItem, other: TItem) => boolean,
): readonly TItem[] {
  if (count === 0) return [];
  for (const [index, item] of items.entries()) {
    const free = items.slice(index + 1).filter((other) => isApart(item, other));
    const others = pickApart(free, count - 1, isApart);
    if (others.length === count - 1) return [item, ...others];
  }
  return [];
}

export function startWideRoll({ expansions, dice, tiles: fed }: WideRoll): GameState {
  const settings = { ...makeFixtureSettings('cities'), expansions, seatCount: 6 } as const;
  const midgame = driveFixtureGame(settings, 'midgame');
  const { board } = midgame;
  const total = dice[0] + dice[1];
  const cornersOf = (tile: TileId) => board.vertices.filter(({ tiles }) => tiles.includes(tile));
  const producing = board.tiles.filter((tile) => isLandTile(tile) && tile.id !== midgame.blocker);
  const chosen = pickApart(producing, fed.length, (one, other) =>
    cornersOf(one.id).every(
      ({ id, neighbours }) =>
        !cornersOf(other.id).some((corner) => corner.id === id || neighbours.includes(corner.id)),
    ),
  );
  if (chosen.length < fed.length) throw new Error('no room for the tiles of this roll');
  const faceOf = (terrain: Terrain, numberToken: typeof OTHER_TOKEN | 10) =>
    ({ kind: 'revealed', terrain, numberToken }) as const;
  const tiles = board.tiles.map((tile) => {
    const { terrain } = fed[chosen.indexOf(tile)] ?? {};
    if (terrain !== undefined) return { ...tile, face: faceOf(terrain, 10) };
    return readNumberToken(tile.face) === total
      ? { ...tile, face: faceOf('wheat', OTHER_TOKEN) }
      : tile;
  });
  const buildings = fed.flatMap(({ seats }, index): Building[] => {
    const corners = pickApart(
      cornersOf(chosen[index]?.id ?? 0),
      CORNERS_OF_ONE_TILE,
      (one, other) => !one.neighbours.includes(other.id),
    );
    return corners.map(({ id }, corner) => ({
      vertex: id,
      seat: seats[corner] ?? 0,
      kind: 'city',
    }));
  });
  const turn = { seat: LONG_NAMED_SEAT, number: 40, hasRolled: false, buildWindow: null };
  return dealTo(
    {
      ...midgame,
      board: { ...board, tiles },
      buildings,
      roads: [],
      bank: FULL_BANK,
      phase: 'roll',
      pending: [],
      turn,
    },
    {},
  );
}

export function startWideDiscard(): GameState {
  const settings = { ...makeFixtureSettings('cities'), seatCount: 6 } as const;
  const midgame = driveFixtureGame(settings, 'midgame');
  const turn = { seat: LONG_NAMED_SEAT, number: 40, hasRolled: true, buildWindow: null };
  const pending = [
    { kind: 'discard', seat: LONG_NAMED_SEAT, count: 16, cause: 'seven' },
    { kind: 'move-blocker', seat: LONG_NAMED_SEAT, blockers: ['blocker'] },
  ] as const;
  const hand = Object.fromEntries(Object.keys(WIDEST_DISCARD).map((card) => [card, 4]));
  return dealTo({ ...midgame, phase: 'awaiting-decisions', pending, turn }, hand);
}

export function startPausedRush(name: 'base' | 'cities'): GameState {
  const { rush, ...table } = startRush(name);
  if (rush === null) throw new Error('no rush');
  const eventDie = name === 'cities' ? 'trade' : null;
  const roll = { dice: [5, 2], eventDie, revision: table.revision, roller: 0 } as const;
  return {
    ...table,
    phase: 'rush-paused',
    rush: { ...rush, nextBlockerMover: 1, clock: { kind: 'paused', setAside: [] } },
    pending: [{ kind: 'move-blocker', seat: 1, blockers: ['blocker'] }],
    deadlines: [],
    diceHistory: [...table.diceHistory, roll],
  };
}

export async function measureLogLine(page: Page) {
  return await page.evaluate((roundnessOfCards) => {
    const button = document.querySelector('[data-testid=log-button]');
    if (button === null) throw new Error('no log button');
    const pill = button.getBoundingClientRect();
    const radius = pill.height / 2;
    const listBoxes = (selector: string, roundness = 0) =>
      [...button.querySelectorAll(selector)].map((part) => ({
        name: selector,
        box: part.getBoundingClientRect(),
        roundness,
      }));
    const cards = listBoxes('[data-card] > :not(.sr-only)', roundnessOfCards);
    const faces = listBoxes('[data-testid=log-gain] > :not([data-card]) > :first-child', 1 / 2);
    const names = listBoxes('[data-log-name]');
    const parts = [...cards, ...faces, ...names, ...listBoxes('[data-dice], svg.shrink-0')];
    const hasLeft = ({ box, roundness }: (typeof parts)[number]) => {
      const corner = box.height * roundness;
      const { left, right, top, bottom } = box;
      return [left + corner, right - corner].some((side) =>
        [top + corner, bottom - corner].some((edge) => {
          const across = Math.max(pill.left + radius - side, side - pill.right + radius, 0);
          return Math.hypot(across, edge - pill.top - radius) + corner > radius;
        }),
      );
    };
    const isCovering = (one: DOMRect, other: DOMRect) =>
      Math.min(one.right, other.right) - Math.max(one.left, other.left) > 0.1 &&
      Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 0.1;
    return {
      cards: cards.length,
      faces: faces.length,
      leastCard: Math.min(...cards.map(({ box }) => box.height)),
      nameWidth: Math.max(0, ...names.map(({ box }) => box.width)),
      faults: [
        ...parts.filter(hasLeft).map(({ name }) => `${name} leaves the pill`),
        ...parts.flatMap(({ name, box }, index) =>
          parts
            .slice(index + 1)
            .filter((other) => isCovering(box, other.box))
            .map((other) => `${name} over ${other.name}`),
        ),
      ],
    };
  }, CARD_ROUNDNESS);
}

export async function measureStrip(page: Page) {
  return await page.evaluate(() => {
    const strip = document.querySelector('[data-testid=board-top-strip]');
    if (strip === null) throw new Error('no strip');
    const boxes = [
      ...strip.querySelectorAll(
        'button, [role=timer], [data-pause], [data-dice] > span, [data-event-die]',
      ),
    ]
      .map((part) => part.getBoundingClientRect())
      .toSorted((left, right) => left.left - right.left);
    const paddings = [...strip.querySelectorAll('[role=timer], [data-pause]')].flatMap((pill) => {
      const { left, right } = pill.getBoundingClientRect();
      const [first, last] = [pill.firstElementChild, pill.lastElementChild];
      if (first === null || last === null) throw new Error('an empty pill');
      return [
        first.getBoundingClientRect().left - left,
        right - last.getBoundingClientRect().right,
      ];
    });
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const middleOf = (part: Element) => {
      const { top, height } = part.getBoundingClientRect();
      return top + height / 2;
    };
    const offCentre = [...strip.querySelectorAll('[data-pause]')].flatMap((pill) =>
      [...pill.querySelectorAll(':scope > svg, [data-testid=blocker-mover] > *')].map((part) =>
        Math.abs(middleOf(part) - middleOf(pill)),
      ),
    );
    return {
      count: boxes.length,
      drawnInThePause: offCentre.length,
      farthestOffCentre: Math.max(0, ...offCentre),
      boxes: boxes.map(({ left, right }) => [left, right]),
      leastGap: Math.min(
        ...boxes.slice(1).map((box, before) => box.left - (boxes[before]?.right ?? 0)),
      ),
      leastPadding: Math.min(...paddings),
      roomAtTheRight:
        strip.getBoundingClientRect().right - Math.max(...boxes.map(({ right }) => right)),
    };
  });
}
