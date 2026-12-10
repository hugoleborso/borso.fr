import { z } from 'zod';
import { parseStoredMap } from '@borso/shared/persistence/browser/stored-value';

const seatSchema = z.object({ playerId: z.string(), playerToken: z.string() });

export type Seat = z.infer<typeof seatSchema>;
export type SeatsByJoinCode = Readonly<Record<string, Seat>>;

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function readSeats(rawValue: string | null): SeatsByJoinCode {
  return parseStoredMap(rawValue, seatSchema);
}

export function withSeat(seats: SeatsByJoinCode, joinCode: string, seat: Seat): SeatsByJoinCode {
  return { ...seats, [joinCode]: seat };
}

export function selectSeat(seats: SeatsByJoinCode, joinCode: string): Seat | null {
  return seats[joinCode] ?? null;
}
