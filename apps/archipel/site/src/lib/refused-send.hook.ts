import type { Action } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { useRef, useState } from 'react';
import { readActionSpot } from './refused-spot.core';
import { REFUSAL_SHOWN_MILLISECONDS, selectLiveRefusal } from './log-order.core';
import type { RefusalNote } from './log-entries.core';
import type { PlayOutcome } from './queries/game.queries';
import { playTableSounds } from './table-sound.adapter';

export interface PlaySender {
  readonly mutate: (
    variables: { readonly action: Action; readonly revisionSeen: number },
    options: { readonly onSuccess: (outcome: PlayOutcome) => void },
  ) => void;
}

export interface RefusedSend {
  readonly refusals: readonly RefusalNote[];
  readonly live: RefusalNote | null;
  readonly send: (action: Action, onDone?: () => void) => void;
}

export interface SendWatch {
  readonly onSend: () => void;
  readonly onRefused: () => void;
}

// @FollowsBlueprint hook-stateful-helper
export function useRefusedSend(
  play: PlaySender,
  own: SeatIndex | null,
  revision: number,
  { onSend, onRefused }: SendWatch,
): RefusedSend {
  const [refusals, setRefusals] = useState<readonly RefusalNote[]>([]);
  const { settledValue: expiredThroughId, settleLater } = useSettledValue(
    0,
    REFUSAL_SHOWN_MILLISECONDS,
  );
  const lastId = useRef(0);
  const send = (action: Action, onDone?: () => void) => {
    onSend();
    play.mutate(
      { action, revisionSeen: revision },
      {
        onSuccess: (outcome) => {
          const { refusal } = outcome;
          if (refusal === null) {
            onDone?.();
            return;
          }
          onRefused();
          playTableSounds(['refused']);
          lastId.current += 1;
          const id = lastId.current;
          setRefusals((current) => [
            {
              id,
              seat: own,
              refusal,
              spot: readActionSpot(action),
              revision: outcome.revision,
            },
            ...current,
          ]);
          settleLater(id);
        },
      },
    );
  };
  return { refusals, live: selectLiveRefusal(refusals, revision, expiredThroughId), send };
}
