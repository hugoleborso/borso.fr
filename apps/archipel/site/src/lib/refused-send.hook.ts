import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { useState } from 'react';
import { readActionSpot } from './refused-spot.core';
import type { RefusalNote } from './log-entries.core';
import type { usePlayAction } from './queries/game.queries';

export interface RefusedSend {
  readonly refusals: readonly RefusalNote[];
  readonly send: (action: Action, onDone?: () => void) => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useRefusedSend(
  play: ReturnType<typeof usePlayAction>,
  own: SeatIndex | null,
  revision: number,
): RefusedSend {
  const [refusals, setRefusals] = useState<readonly RefusalNote[]>([]);
  const send = (action: Action, onDone?: () => void) => {
    play.mutate(
      { action, revisionSeen: revision },
      {
        onSuccess: ({ refusal }) => {
          if (refusal === null) {
            onDone?.();
            return;
          }
          setRefusals((current) => [
            { id: current.length + 1, seat: own, refusal, spot: readActionSpot(action) },
            ...current,
          ]);
        },
      },
    );
  };
  return { refusals, send };
}
