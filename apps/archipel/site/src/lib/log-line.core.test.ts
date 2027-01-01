import type { HandCardCounts } from '@domain/board/board.types';
import { describe, expect, it } from 'vitest';
import type { LogPart } from './log-entries.core';
import {
  countDrawnCopies,
  describeLogLine,
  fitLine,
  isLineCrowded,
  isOfferCrowded,
} from './log-line.core';

const DICE: LogPart = { kind: 'dice', dice: [6, 5] };
const SIX_SEATS = [0, 1, 2, 3, 4, 5] as const;

const gain = (seat: (typeof SIX_SEATS)[number] | null, counts: readonly number[]): LogPart => ({
  kind: 'gain',
  seat,
  cards: counts.map((count) => ({ card: 'wood', count })),
});

const trade = (receive: HandCardCounts): LogPart[] => [
  { kind: 'cards', cards: { wood: 2 } },
  { kind: 'swap' },
  { kind: 'cards', cards: receive },
];

const offer = (counts: readonly number[]) =>
  counts.map((count) => ({ card: 'wood' as const, count }));

// @FollowsBlueprint test-pure-unit
describe('countDrawnCopies', () => {
  it('draws one or two cards of a kind, and one with its count from three', () => {
    expect([1, 2, 3, 7].map(countDrawnCopies)).toEqual([1, 2, 1, 1]);
  });
});

describe('isOfferCrowded', () => {
  it('is crowded from a seventh mark, a card or the count beside it', () => {
    expect(isOfferCrowded(offer([2, 2, 2]))).toBe(false);
    expect(isOfferCrowded(offer([12, 3, 2]))).toBe(false);
    expect(isOfferCrowded(offer([2, 2, 2, 1]))).toBe(true);
    expect(isOfferCrowded(offer([3, 3, 3, 3]))).toBe(true);
  });
});

describe('isLineCrowded', () => {
  it('is crowded from a fourth drawn card, on both sides of a trade together', () => {
    expect(isLineCrowded(trade({ ore: 5 }))).toBe(false);
    expect(isLineCrowded(trade({ ore: 2 }))).toBe(true);
  });

  it('counts the face of another seat as a card', () => {
    expect(isLineCrowded([gain(null, [1, 1, 1])])).toBe(false);
    expect(isLineCrowded([gain(1, [2])])).toBe(false);
    expect(isLineCrowded([gain(1, [1, 1, 1])])).toBe(true);
    expect(isLineCrowded([{ kind: 'dice', dice: [3, 4] }])).toBe(false);
  });
});

function readRows(card: string): number[][] {
  const row = /min\(([\d.]+)px, max\(100cqw \/ ([\d.]+), \(100cqw - ([\d.]+)px\) \* 1000\)\)/g;
  return Array.from(card.matchAll(row), (found) =>
    found.slice(1).map((digits) => Number(Number(digits).toFixed(2))),
  );
}

describe('fitLine', () => {
  it.each([
    [
      'one card',
      [DICE, gain(null, [1])],
      '73.85px',
      [
        [26, 3.45, 72.85],
        [20, 2.15, 40.85],
        [12, 2.15, 25.8],
      ],
    ],
    [
      'the face and the count of another seat',
      [DICE, gain(1, [1, 3]), gain(null, [2])],
      '173.55px',
      [
        [20, 8.9, 172.55],
        [20, 6.45, 124.55],
        [12, 4.05, 48.6],
      ],
    ],
    [
      'a trade',
      trade({ ore: 5 }),
      '130.66px',
      [
        [26, 5.61, 129.66],
        [20, 3.08, 58.3],
        [12, 2.23, 26.76],
      ],
    ],
  ] as const)(
    'sizes the cards of %s to the longest of one, two or three rows',
    (_case, parts, room, rows) => {
      const line = fitLine(parts);
      expect(line).toMatchObject({ parts, isOverfull: false, room });
      expect(readRows(line.card)).toEqual(rows);
      expect(line.card).toMatch(/^max\(min\(.*\), min\(.*\), min\(.*\)\)$/);
    },
  );

  it('keeps each gain whole while three rows of cards hold them', () => {
    expect(
      fitLine([
        gain(
          null,
          Array.from({ length: 11 }, () => 1),
        ),
      ]).isOverfull,
    ).toBe(false);
    const parts = [DICE, ...SIX_SEATS.map((seat) => gain(seat, [2, 1]))];
    expect(fitLine(parts)).toMatchObject({ parts, isOverfull: false });
  });

  it('lets a gain go on in the next row once three rows cannot hold them whole', () => {
    const parts = [DICE, ...SIX_SEATS.map((seat) => gain(seat, [2, 2]))];
    const line = fitLine(parts);
    expect(line.isOverfull).toBe(true);
    expect(line.parts).toEqual([
      DICE,
      ...SIX_SEATS.flatMap((seat) => [gain(seat, [2]), gain(null, [2])]),
    ]);
    expect(readRows(line.card)).toEqual([
      [20, 36.35, 724.85],
      [20, 19.2, 382.85],
      [12, 13.5, 162],
    ]);
  });
});

describe('describeLogLine', () => {
  const ACTOR = { name: 'Zoé', colour: 'red', isBot: false } as const;
  const GAIN = [gain(null, [1])];
  const LINE = { actor: ACTOR, parts: GAIN, isRefusal: false, isCompact: true };

  it('fits a compact line to its room and names who acted', () => {
    expect(describeLogLine(LINE)).toStrictEqual({
      namedActor: ACTOR,
      isSmall: false,
      isBetweenSeats: false,
      fit: fitLine(GAIN),
    });
  });

  it('leaves the name out of a compact refusal only, which wraps', () => {
    const refusal = { ...LINE, isRefusal: true };
    expect(describeLogLine(refusal)).toMatchObject({ namedActor: null, fit: null });
    expect(describeLogLine({ ...refusal, isCompact: false }).namedActor).toBe(ACTOR);
  });

  it('wraps a line of the full log', () => {
    expect(describeLogLine({ ...LINE, isCompact: false }).fit).toBeNull();
  });

  it('keeps a compact line between two seats whole', () => {
    const parts: LogPart[] = [...GAIN, { kind: 'seat', seat: 1 }];
    expect(describeLogLine({ ...LINE, parts })).toMatchObject({ isBetweenSeats: true, fit: null });
    expect(describeLogLine({ ...LINE, parts, isCompact: false }).isBetweenSeats).toBe(false);
  });

  it('draws a crowded line small', () => {
    const parts = [gain(null, [2, 2, 2, 2, 2, 2])];
    expect(isLineCrowded(parts)).toBe(true);
    expect(describeLogLine({ ...LINE, parts }).isSmall).toBe(true);
  });
});
