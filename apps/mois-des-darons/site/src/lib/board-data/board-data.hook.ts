import { useMemo } from 'react';
import { useBoards } from '../queries/boards.queries';
import { isReadMissing } from '../queries/failed-reads.core';
import { useSuccesses } from '../queries/successes.queries';
import { useTasks } from '../queries/tasks.queries';
import { type BoardData, buildBoardData } from './board-facts.core';

export interface BoardDataReading {
  readonly data: BoardData | undefined;
  readonly isError: boolean;
  readonly refetch: () => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useBoardData(now: string): BoardDataReading {
  const boards = useBoards();
  const successes = useSuccesses();
  const tasks = useTasks();
  const reads = [boards, successes, tasks];
  const members = boards.data?.members;
  const declared = successes.data?.successes;
  const proposed = tasks.data?.tasks;
  const boardData = useMemo(
    () =>
      members === undefined || declared === undefined || proposed === undefined
        ? undefined
        : buildBoardData({ successes: declared, tasks: proposed, members, now }),
    [members, declared, proposed, now],
  );
  return {
    data: boardData,
    isError: isReadMissing(reads),
    refetch: () => {
      for (const read of reads) void read.refetch();
    },
  };
}
