import type { GameView } from '../games/games.types';

const SOCKET_FRAME_BYTES = 32_768;
const FRAME_HEADROOM_BYTES = 768;

export const NOTICE_THRESHOLD_BYTES = SOCKET_FRAME_BYTES - FRAME_HEADROOM_BYTES;

export interface GameBroadcast {
  readonly kind: 'game';
  readonly game: GameView;
}

export interface GameChangedNotice {
  readonly kind: 'game-changed';
  readonly joinCode: string;
  readonly revision: number;
}

export type BroadcastMessage = GameBroadcast | GameChangedNotice;

function countBytes(message: BroadcastMessage): number {
  return new TextEncoder().encode(JSON.stringify(message)).length;
}

// @FollowsBlueprint core-decision
export function selectBroadcastMessage(game: GameView): BroadcastMessage {
  const whole: GameBroadcast = { kind: 'game', game };
  if (countBytes(whole) < NOTICE_THRESHOLD_BYTES) return whole;
  return { kind: 'game-changed', joinCode: game.joinCode, revision: game.revision };
}
