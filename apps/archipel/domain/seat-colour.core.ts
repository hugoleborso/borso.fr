import { PLAYER_COLOURS, type PlayerColour, type SeatIndex } from './game-settings.types';

export interface WornColour {
  readonly seat: SeatIndex;
  readonly colour: PlayerColour;
}

// @FollowsBlueprint domain-shared-selection
export function chooseSeatColour(
  taken: readonly PlayerColour[],
  seat: SeatIndex,
  preferred: PlayerColour | null = null,
): PlayerColour | null {
  const candidates = [preferred, PLAYER_COLOURS[seat], ...PLAYER_COLOURS];
  return (
    candidates.find(
      (colour): colour is PlayerColour => typeof colour === 'string' && !taken.includes(colour),
    ) ?? null
  );
}

export function predictSeatColours(
  seatCount: number,
  worn: readonly WornColour[],
): ReadonlyMap<SeatIndex, PlayerColour> {
  const colours = new Map(worn.map(({ seat, colour }) => [seat, colour]));
  for (let seat = 0; seat < seatCount; seat += 1) {
    const colour = colours.get(seat) ?? chooseSeatColour([...colours.values()], seat);
    if (colour !== null) colours.set(seat, colour);
  }
  return colours;
}
