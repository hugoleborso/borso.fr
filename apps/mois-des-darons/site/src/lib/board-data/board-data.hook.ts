import { useBoards } from '../queries/boards.queries';
import { useSuccesses } from '../queries/successes.queries';
import { useTasks } from '../queries/tasks.queries';
import { type BoardData, buildBoardFacts } from './board-facts.core';

export interface BoardDataReading {
  readonly data: BoardData | undefined;
  readonly isError: boolean;
  readonly refetch: () => void;
}

// @FollowsBlueprint hook-stateless-callback
export function useBoardData(): BoardDataReading {
  const boards = useBoards();
  const successes = useSuccesses();
  const tasks = useTasks();
  const reads = [boards, successes, tasks];
  const isRead =
    boards.data !== undefined && successes.data !== undefined && tasks.data !== undefined;
  return {
    data: isRead
      ? {
          facts: buildBoardFacts(successes.data.successes, tasks.data.tasks),
          members: boards.data.members,
          tasks: tasks.data.tasks,
        }
      : undefined,
    isError: reads.some((read) => read.data === undefined && read.isError),
    refetch: () => {
      for (const read of reads) void read.refetch();
    },
  };
}
