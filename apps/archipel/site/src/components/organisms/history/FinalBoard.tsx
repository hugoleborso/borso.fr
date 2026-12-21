import { reduceAll } from '@domain/reduce.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { PlayerColour } from '@domain/game-settings.types';
import { Board } from '@site/components/organisms/Board';
import { useReplaySource } from '@site/lib/history/history.queries';
import { useMemo } from 'react';

interface FinalBoardProps {
  readonly code: string;
  readonly seatColours: readonly PlayerColour[];
}

const IGNORE_ACTION = () => undefined;

// @FollowsBlueprint organism-query-owning
export function FinalBoard({ code, seatColours }: FinalBoardProps) {
  const source = useReplaySource(code);
  const view = useMemo(
    () =>
      source.data === undefined
        ? null
        : buildSeatView(reduceAll(createInitialState(source.data.settings), source.data.records), {
            kind: 'replay',
          }),
    [source.data],
  );
  return (
    <div className="bg-table rounded-panel border-parchment-edge aspect-[4/3] w-full shrink-0 overflow-hidden border-[3px]">
      {view === null ? null : (
        <Board view={view} onAction={IGNORE_ACTION} seatColours={seatColours} />
      )}
    </div>
  );
}
