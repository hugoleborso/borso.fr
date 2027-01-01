export interface MeetingOfTheDay {
  readonly startsAt: string;
  readonly matters: boolean;
}

export interface IdentifiedTodo {
  readonly id: string;
}

const DAY_TODO_LIMIT = 3;
const WRITTEN_TIME_START = 11;
const WRITTEN_TIME_END = 16;

function compareStarts(left: MeetingOfTheDay, right: MeetingOfTheDay): number {
  return Date.parse(left.startsAt) - Date.parse(right.startsAt);
}

// @FollowsBlueprint core-view-projection
export function selectNextMeetingThatMatters<Meeting extends MeetingOfTheDay>(
  meetings: readonly Meeting[],
  now: number,
): Meeting | null {
  return (
    [...meetings]
      .sort(compareStarts)
      .find((meeting) => meeting.matters && Date.parse(meeting.startsAt) > now) ?? null
  );
}

export function countOtherMeetings(meetings: readonly unknown[]): number | null {
  const otherCount = meetings.length - 1;
  return otherCount > 0 ? otherCount : null;
}

export function readWrittenTime(startsAt: string): string {
  return startsAt.slice(WRITTEN_TIME_START, WRITTEN_TIME_END);
}

export function selectDayTodos<Todo extends IdentifiedTodo>(
  todoIds: readonly string[],
  personalTodos: readonly Todo[],
): Todo[] {
  const todosById = new Map(personalTodos.map((todo) => [todo.id, todo]));
  return todoIds
    .map((todoId) => todosById.get(todoId))
    .filter((todo): todo is Todo => todo !== undefined)
    .slice(0, DAY_TODO_LIMIT);
}
