export interface SeatStackView<Seat> {
  readonly drawn: readonly Seat[];
  readonly lastIndex: number;
  readonly chipCount: number;
}

const MOST_DISCS_IN_A_ROW = 6;

// @FollowsBlueprint core-view-projection
export function describeSeatStack<Seat>(seats: readonly Seat[]): SeatStackView<Seat> {
  if (seats.length > MOST_DISCS_IN_A_ROW) {
    const drawn = seats.slice(0, MOST_DISCS_IN_A_ROW - 1);
    return { drawn, lastIndex: drawn.length, chipCount: MOST_DISCS_IN_A_ROW };
  }
  const lastIndex = seats.length - 1;
  return { drawn: seats, lastIndex, chipCount: Math.max(lastIndex, 0) };
}
