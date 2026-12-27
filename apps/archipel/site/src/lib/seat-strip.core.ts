import type { SeatView } from '@domain/views/seat-view.types';
import { countOwnPanel, type PanelState, selectOwnSeat } from './game-screen.core';
import { measureTwoLineEms } from './text-room.utils';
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

export interface CountsRoom {
  readonly points: 'line' | 'large' | 'medium' | 'small';
  readonly cards: 'line' | 'room' | 'tight';
  readonly isPacked: boolean;
}

const FIRST_OF_TWO_DIGITS = 10;
const CROWDED_ROW = 5;
const FULL_ROW = 6;
const PACKED_ROW = 4;
const MOST_EMS_BESIDE_THE_COUNTS = 6;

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

export function selectCountsRoom(
  { points, handCount }: Pick<PanelState, 'points' | 'handCount'>,
  look: SeatLook,
  isCrowded: boolean,
): CountsRoom {
  if (look === 'line') return { points: 'line', cards: 'line', isPacked: false };
  const isTight = look === 'below' && isCrowded;
  const hasManyPoints = points >= FIRST_OF_TWO_DIGITS;
  const hasManyCards = handCount >= FIRST_OF_TWO_DIGITS;
  const tightPoints = hasManyPoints ? 'small' : 'medium';
  return {
    points: isTight ? tightPoints : 'large',
    cards: hasManyCards ? 'tight' : 'room',
    isPacked: isTight && hasManyPoints && hasManyCards,
  };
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
