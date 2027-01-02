import type { GameErrorCode } from '@domain/game-error.core';
import { type PirateAvatar, readStoredAvatar } from '@domain/pirate-avatar.core';
import type { PlayerColor, PlayerIcon, PlayerMark } from '@domain/player-mark.core';
import { isChangedMeanwhile } from './game-write.core';

const PLAYER_FIELDS = ['name', 'icon', 'color', 'avatar'] as const;

export interface PlayerChangesInput {
  readonly name?: string | undefined;
  readonly icon?: PlayerIcon | undefined;
  readonly color?: PlayerColor | undefined;
  readonly avatar?: PirateAvatar | undefined;
}

export interface PlayerWriteInput extends PlayerChangesInput {
  readonly seen?: PlayerChangesInput | undefined;
}

export interface PlayerChanges {
  readonly name?: string;
  readonly icon?: PlayerIcon;
  readonly color?: PlayerColor;
  readonly avatar?: string;
}

export interface StoredSeat extends PlayerMark {
  readonly id: string;
  readonly seat: number;
  readonly name: string;
  readonly avatar: string | null;
}

export function selectPlayerChanges(input: PlayerChangesInput): PlayerChanges {
  return {
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.icon === undefined ? {} : { icon: input.icon }),
    ...(input.color === undefined ? {} : { color: input.color }),
    ...(input.avatar === undefined ? {} : { avatar: JSON.stringify(input.avatar) }),
  };
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function refusePlayerWrite(
  seats: readonly StoredSeat[],
  playerId: string,
  input: PlayerWriteInput,
): GameErrorCode | null {
  const seat = seats.find((candidate) => candidate.id === playerId);
  if (seat === undefined) return 'player-not-found';
  const changes = selectPlayerChanges(input);
  const seen = selectPlayerChanges(input.seen ?? {});
  const stored = { ...seat, avatar: JSON.stringify(readStoredAvatar(seat.avatar, seat.seat)) };
  const written = PLAYER_FIELDS.filter((field) => changes[field] !== undefined);
  if (written.some((field) => seen[field] === undefined)) return 'value-out-of-range';
  return written.some((field) => isChangedMeanwhile(stored[field], seen[field], changes[field]))
    ? 'player-changed'
    : null;
}
