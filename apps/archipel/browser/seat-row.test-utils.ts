import type { GameState } from '@domain/game-state.types';
import type { SeatCount, SeatIndex } from '@domain/game-settings.types';
import { TAKEOVER_BOT_PROFILE } from '@domain/rules/deadline.core';
import { withHand } from '@domain/rules/game-fixture.test-utils';
import { countCards } from '@domain/rules/hand.core';
import { makeFixtureSettings } from '@site/components/organisms/board-fixtures.core';
import { driveFixtureGame } from '@site/components/organisms/board-fixtures.test-utils';
import { describe, expect, it } from 'vitest';
import {
  type ChangeSeat,
  dealTo,
  measureSeats,
  takeOver,
  turnToRush,
  type ViewportSize,
} from './browser-table.test-utils';
import { LONG_NAMED_SEAT } from './narrow-parts.test-utils';
import { enrich, startCities } from './rich-table.test-utils';
import { useStage } from './table-stage.test-utils';

const CITIES_WORTH_THE_HIGHEST_TARGET = 10;
const POINTS_OF_A_CITY = 2;
const FORTY_CARDS = { wood: 8, brick: 8, wheat: 8, wool: 8, ore: 8 };
const WIDEST_COUNTS = [
  { cityCount: CITIES_WORTH_THE_HIGHEST_TARGET, hand: FORTY_CARDS },
  { cityCount: 2, hand: FORTY_CARDS },
  { cityCount: 4, hand: { wood: 10, ore: 9 } },
  { cityCount: 2, hand: { wood: 8, ore: 4 } },
  { cityCount: 4, hand: { wood: 9 } },
  { cityCount: CITIES_WORTH_THE_HIGHEST_TARGET, hand: { wood: 8 } },
];
const MIXED_COUNTS: readonly (readonly (readonly [points: number, cards: number])[])[] = [
  [
    [4, 3],
    [10, 9],
    [7, 5],
    [11, 12],
    [6, 7],
    [9, 12],
  ],
  [
    [4, 3],
    [10, 9],
    [7, 5],
    [6, 12],
    [3, 4],
    [2, 0],
  ],
  [
    [5, 4],
    [7, 5],
    [10, 9],
    [11, 12],
    [20, 45],
    [4, 40],
  ],
  [
    [4, 3],
    [20, 45],
    [7, 5],
    [3, 6],
    [6, 7],
    [2, 2],
  ],
];
const RESOURCES = ['wood', 'brick', 'wheat', 'wool', 'ore'] as const;
const BOT_SEAT = 2;
const HARD_NAMES = [
  { name: 'W'.repeat(24), lines: /^W+\|?W+$/ },
  { name: 'Maximilienne-Alexandrine', lines: /^Maximilienne-\|?Alexandrine$/ },
  { name: '⚽'.repeat(12), lines: /^⚽+\|?⚽+$/ },
  { name: 'Zoé', lines: /^Zoé$/ },
  { name: 'Marie-Christine', lines: /^Marie-\|?Christine$/ },
  { name: 'Émile-Édouard Châtelain', lines: /^Émile-\|?Édouard \|?Châtelain$/ },
  { name: '👑 Léa 👑', lines: /^👑 \|?Léa \|?👑$/ },
];
const RING = 3;
const MOST_SEATS_BESIDE_THEIR_COUNTS = 4;
const LEAST_CLEAN_GAP = 1;
const LEAST_ROOM_UNDER_STATUS = 1;
const LEAST_ROOM_UNDER_FACE = 1.5;
const LEAST_ROOM_OVER_FACE = 1.5;

type SeatCounts = (typeof MIXED_COUNTS)[number];

function startMixed(seatCount: SeatCount, counts: SeatCounts, turn: SeatIndex): GameState {
  const midgame = driveFixtureGame({ ...makeFixtureSettings('base'), seatCount }, 'midgame');
  const buildings = midgame.seats.flatMap(({ seat }) => {
    const [points = 0] = counts[seat] ?? [];
    const cityCount = Math.floor(points / POINTS_OF_A_CITY);
    return midgame.board.vertices
      .filter(({ id }) => id % seatCount === seat)
      .slice(0, cityCount + (points % POINTS_OF_A_CITY))
      .map(({ id }, index) => ({
        vertex: id,
        seat,
        kind: index < cityCount ? ('city' as const) : ('settlement' as const),
      }));
  });
  const dealt = midgame.seats.reduce((state, { seat }) => {
    const [, cards = 0] = counts[seat] ?? [];
    const share = Math.ceil(cards / RESOURCES.length);
    const hand = RESOURCES.map((resource, index) => {
      const left = Math.max(0, cards - share * index);
      return [resource, Math.min(share, left)] as const;
    });
    return withHand(state, seat, Object.fromEntries(hand));
  }, midgame);
  return {
    ...dealt,
    buildings,
    phase: 'main',
    pending: [],
    turn: { seat: turn, number: 40, hasRolled: true, buildWindow: null },
    awards: { ...midgame.awards, longestRoad: null, largestArmy: null },
    seats: takeOver(dealt, (seat) => seat !== 0 && seat !== BOT_SEAT),
  };
}

const seatBot: ChangeSeat = (seat) =>
  seat === BOT_SEAT ? { kind: 'bot', bot: TAKEOVER_BOT_PROFILE } : {};

// @FollowsBlueprint test-exhaustive-domain
export function describeSeatRowOn(viewport: ViewportSize): void {
  describe(`the seats on a phone of ${viewport.width} px`, () => {
    const openStage = useStage(viewport);

    it.each(
      ([4, 5, 6] as const).flatMap((seatCount) =>
        (['classic', 'rush'] as const).map((mode) => ({ seatCount, mode })),
      ),
    )(
      'hold the widest counts and the state of $seatCount players of a $mode game apart, inside their rounded corners',
      async ({ seatCount, mode }) => {
        const opening = startCities(seatCount);
        const table = await openStage(opening);
        for (const { cityCount, hand } of WIDEST_COUNTS) {
          for (const turn of mode === 'rush' ? [0] : [0, LONG_NAMED_SEAT]) {
            const rich = enrich(dealTo(opening, hand), turn, cityCount);
            const seated = { ...rich, seats: takeOver(rich, (seat) => seat !== 0) };
            const state = mode === 'rush' ? turnToRush(seated) : seated;
            await table.show({ ...state, revision: table.read().revision + 1 });
            const seats = await measureSeats(table.page);
            expect(seats).toHaveLength(seatCount);
            expect(seats.filter(({ hasStatus }) => hasStatus)).toHaveLength(seatCount - 1);
            for (const seat of seats) {
              expect(seat).toMatchObject({ isInside: true, faults: [], cards: countCards(hand) });
              expect(seat.points).toBeGreaterThanOrEqual(cityCount * POINTS_OF_A_CITY);
            }
          }
        }
        await table.close();
      },
    );

    it.each([4, 5, 6] as const)(
      'draw %s players as one row, whatever the counts of each, with clean room around the open one',
      async (seatCount) => {
        const opening = startMixed(seatCount, [], 0);
        const table = await openStage(opening, 'reduce', seatBot);
        for (const counts of MIXED_COUNTS) {
          const turns = opening.seats.map(({ seat }) => startMixed(seatCount, counts, seat));
          for (const state of [turnToRush(startMixed(seatCount, counts, 0)), ...turns]) {
            await table.show({ ...state, revision: table.read().revision + 1 });
            const seats = await measureSeats(table.page);
            const shown = seats.map(({ points, cards }) => [points, cards]);
            expect(shown).toEqual(counts.slice(0, seatCount));
            expect(seats.flatMap(({ faults }) => faults)).toEqual([]);
            const layouts = seats.filter(({ isOpen }) => !isOpen).map(({ layout }) => layout);
            expect(layouts).toEqual(layouts.map(() => layouts[0]));
            const isStacked = state.turn !== null && seatCount <= MOST_SEATS_BESIDE_THEIR_COUNTS;
            const uneven = layouts.filter(
              ({ points, cards }) => !isStacked && points[1] !== cards[1],
            );
            expect(uneven).toEqual([]);
            const gaps = seats.slice(1).map(({ left, isOpen }, index) => {
              const before = seats[index];
              const ring = isOpen || before?.isOpen === true ? RING : 0;
              return left - (before?.right ?? 0) - ring;
            });
            expect(Math.min(...gaps)).toBeGreaterThanOrEqual(LEAST_CLEAN_GAP);
          }
        }
        await table.close();
      },
    );

    it.each(
      ([4, 5, 6] as const).flatMap((seatCount) =>
        HARD_NAMES.map((hard) => ({ seatCount, ...hard })),
      ),
    )(
      'hold the face and the badge of the open one clear of $name, on two lines at most and cut at its hyphen, among $seatCount',
      async ({ seatCount, name, lines }) => {
        const opening = startMixed(seatCount, [], 1);
        const table = await openStage(opening, 'reduce', () => ({ nickname: name }));
        for (const counts of MIXED_COUNTS) {
          const state = startMixed(seatCount, counts, 1);
          await table.show({ ...state, revision: table.read().revision + 1 });
          const seats = await measureSeats(table.page);
          expect(seats.flatMap(({ faults }) => faults)).toEqual([]);
          const open = seats.find(({ isOpen }) => isOpen);
          const isClear =
            open?.isNameUnder === false || (open?.roomUnderStatus ?? 0) >= LEAST_ROOM_UNDER_STATUS;
          expect(isClear).toBe(true);
          const roomUnderFace = open?.isNameUnder === false ? Infinity : open?.roomUnderFace;
          expect(roomUnderFace).toBeGreaterThanOrEqual(LEAST_ROOM_UNDER_FACE);
          expect(open?.roomOverFace).toBeGreaterThanOrEqual(LEAST_ROOM_OVER_FACE);
          expect(open?.nameLines.join('|')).toMatch(lines);
        }
        await table.close();
      },
    );
  });
}
