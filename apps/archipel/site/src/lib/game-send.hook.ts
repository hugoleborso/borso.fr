import type { SeatIndex } from '@domain/game-settings.types';
import { type FailedSend, useFailedSend } from './failed-send.hook';
import { usePlayAction } from './queries/game.queries';
import { type RefusedSend, useRefusedSend } from './refused-send.hook';

export interface GameSend extends RefusedSend {
  readonly play: ReturnType<typeof usePlayAction>;
  readonly failure: FailedSend;
}

// @FollowsBlueprint hook-stateful-helper
export function useGameSend(
  code: string,
  token: string | null,
  own: SeatIndex | null,
  revision: number,
): GameSend {
  const failure = useFailedSend();
  const play = usePlayAction(code, token, failure.show);
  const refused = useRefusedSend(play, own, revision, failure.clear);
  return { ...refused, play, failure };
}
