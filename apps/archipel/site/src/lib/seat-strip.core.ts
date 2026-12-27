import type { SeatView } from '@domain/views/seat-view.types';
import { countOwnPanel, type PanelState, selectOwnSeat } from './game-screen.core';
import { estimateTextEms, measureTwoLineEms } from './text-room.utils';
import { selectTurnSeat } from './turn-light.core';

export type SeatPlace = 'line' | 'beside' | 'below';
export type SeatLook = SeatPlace | 'open' | 'open-over-name';

export interface StripSeat {
  readonly panel: PanelState;
  readonly isOwn: boolean;
  readonly isOpen: boolean;
}

export interface SharedClock {
  readonly deadline: string | null;
}

interface StripShape {
  readonly isWide: boolean;
  readonly isRush: boolean;
  readonly seatCount: number;
}

type ClosedCards = 'room' | 'tight' | 'packed';
type Counts = Pick<PanelState, 'points' | 'handCount'>;

export interface CountsRoom {
  readonly points: 'line' | keyof typeof POINT_PIXELS;
  readonly pointsFont: string | null;
  readonly cards: 'line' | ClosedCards;
  readonly isPacked: boolean;
}

const FIRST_OF_TWO_DIGITS = 10;
const CROWDED_ROW = 5;
const FULL_ROW = 6;
const PACKED_ROW = 4;
const MOST_EMS_BESIDE_THE_COUNTS = 6;
const POINT_PIXELS = { large: 18, medium: 16, small: 14 } as const;
const CARD_PIXELS: Readonly<
  Record<ClosedCards, { readonly icon: number; readonly gap: number; readonly digits: number }>
> = {
  room: { icon: 12, gap: 2, digits: 12 },
  tight: { icon: 9, gap: 2, digits: 12 },
  packed: { icon: 8, gap: 1, digits: 11 },
};
const COUNTS_GAP = { roomy: 3, packed: 1 } as const;
const SIDE_ROOM = { roomy: 8, packed: 3 } as const;
const CARDS_BESIDE_THE_FACE = 26;

// @FollowsBlueprint core-view-projection
export function listStripSeats(view: SeatView, panels: readonly PanelState[]): StripSeat[] {
  const own = selectOwnSeat(view);
  const playing = selectTurnSeat(view);
  return panels.map((panel) => {
    const isOwn = panel.seat === own;
    return {
      panel: (isOwn ? countOwnPanel(panel, view) : null) ?? panel,
      isOwn,
      isOpen: panel.seat === playing,
    };
  });
}

export function selectSeatLook(
  { isOwn, isOpen }: StripSeat,
  name: string,
  shape: StripShape,
): SeatLook {
  const place = selectSeatPlace(shape);
  if (place === 'line' || !isOpen) return place;
  if (isRowFull(shape.seatCount) && !isOwn) return 'open-over-name';
  const isLong = measureTwoLineEms(name) > MOST_EMS_BESIDE_THE_COUNTS;
  return isLong && shape.seatCount >= PACKED_ROW ? 'open-over-name' : 'open';
}

export function isNamedLook(look: SeatLook): boolean {
  return look === 'line' || look === 'open' || look === 'open-over-name';
}

export function isRowSpare(seats: readonly StripSeat[], sharedClock: SharedClock | null): boolean {
  return sharedClock === null && !seats.some((seat) => seat.isOpen);
}

function selectCards(handCount: number): ClosedCards {
  return handCount < FIRST_OF_TWO_DIGITS ? 'room' : 'tight';
}

function measureCards(cards: ClosedCards, handCount: number): number {
  const { icon, gap, digits } = CARD_PIXELS[cards];
  return icon + gap + digits * estimateTextEms(String(handCount));
}

function selectPointsSize(points: number, isCrowded: boolean): keyof typeof POINT_PIXELS {
  if (!isCrowded) return 'large';
  return points >= FIRST_OF_TWO_DIGITS ? 'small' : 'medium';
}

function fitCountsBelow({ points, handCount }: Counts, isCrowded: boolean): CountsRoom {
  const size = selectPointsSize(points, isCrowded);
  const pointEms = estimateTextEms(String(points));
  const roomy = selectCards(handCount);
  const widest = isCrowded ? Math.max(points, handCount) : Math.min(points, handCount);
  const isPacked = widest >= FIRST_OF_TWO_DIGITS;
  const cards = isPacked ? 'packed' : roomy;
  const place = isPacked || isCrowded ? 'packed' : 'roomy';
  const gap = COUNTS_GAP[isPacked ? 'packed' : 'roomy'];
  const taken = SIDE_ROOM[place] + gap + measureCards(cards, handCount);
  const pointsFont = `min(${POINT_PIXELS[size]}px, (100cqw - ${taken}px) / ${pointEms})`;
  return { points: size, pointsFont, cards, isPacked };
}

function selectCardsBeside(handCount: number): ClosedCards {
  const cards = selectCards(handCount);
  return measureCards(cards, handCount) > CARDS_BESIDE_THE_FACE ? 'packed' : cards;
}

export function selectCountsRoom(counts: Counts, look: SeatLook, isCrowded: boolean): CountsRoom {
  if (look === 'below') return fitCountsBelow(counts, isCrowded);
  if (look === 'line') return { points: 'line', pointsFont: null, cards: 'line', isPacked: false };
  const { points, handCount } = counts;
  if (look === 'beside') {
    const cards = selectCardsBeside(handCount);
    return { points: 'large', pointsFont: null, cards, isPacked: false };
  }
  const isPacked = isCrowded && points >= FIRST_OF_TWO_DIGITS;
  const roomy = selectCards(handCount);
  const cards = isPacked && roomy === 'tight' ? 'packed' : roomy;
  return { points: 'large', pointsFont: null, cards, isPacked };
}

export function isRowCrowded(seatCount: number): boolean {
  return seatCount >= CROWDED_ROW;
}

function isRowFull(seatCount: number): boolean {
  return seatCount >= FULL_ROW;
}

function selectSeatPlace({ isWide, isRush, seatCount }: StripShape): SeatPlace {
  if (isWide) return 'line';
  return isRush || isRowCrowded(seatCount) ? 'below' : 'beside';
}

export function isClockAmongSeats(view: SeatView, isWide: boolean): boolean {
  const isRushLive = view.rush !== null && view.phase !== 'finished';
  return isRushLive && selectOwnSeat(view) !== null && !isWide;
}

export function isRowCompact({ seats, cities }: Pick<SeatView, 'seats' | 'cities'>): boolean {
  return cities !== null || isRowFull(seats.length);
}
