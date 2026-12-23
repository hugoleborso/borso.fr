import {
  type GameSettings,
  POINT_TARGET_BOUNDS,
  SEAT_COUNT_BOUNDS,
  type SeatCount,
} from '@domain/game-settings.types';
import { type CreateGameInput, seatCountSchema } from '../games/games.schema';

type LobbySettings = CreateGameInput['settings'];

export const FIRST_GROUP_SETTINGS: LobbySettings = {
  mode: 'classic',
  expansions: [],
  dice: 'random',
  mapLayout: 'standard',
  pointTarget: 10,
  friendlyBlocker: false,
  rushClockSeconds: 30,
  turnTimerSeconds: null,
  seatCount: 4,
};

function fitSeatCount(memberCount: number): SeatCount {
  return seatCountSchema.parse(
    Math.min(SEAT_COUNT_BOUNDS.maximum, Math.max(SEAT_COUNT_BOUNDS.minimum, memberCount)),
  );
}

// @FollowsBlueprint core-next-round-of-the-same-group
export function chooseGroupGameSettings(
  last: GameSettings | null,
  memberCount: number,
): LobbySettings {
  if (last === null) return { ...FIRST_GROUP_SETTINGS, seatCount: fitSeatCount(memberCount) };
  const { mapSeed: _ignoredSeed, ...kept } = last;
  return {
    ...kept,
    expansions: [...last.expansions],
    pointTarget: Math.min(
      POINT_TARGET_BOUNDS.maximum,
      Math.max(POINT_TARGET_BOUNDS.minimum, last.pointTarget),
    ),
  };
}
