import { compareByDueDate, isShownOnDay, type MomentTodo } from './todo-moments.core';

export interface TopicTodo extends MomentTodo {
  readonly topic?: string;
}

export interface NamedCommitment {
  readonly path: string;
}

export interface CommitmentSorter {
  readonly page: string;
  readonly commitmentPaths: readonly string[];
}

export interface TopicGroup<Todo, Commitment, Topic> {
  readonly topic: Topic | null;
  readonly todos: Todo[];
  readonly awaited: Commitment[];
  readonly isEmpty: boolean;
}

const AWAITED_DIRECTION = 'awaited';
const ONE_GLANCE_TITLE_LENGTH = 80;

export function isReadAtOneGlance(title: string): boolean {
  return title.length <= ONE_GLANCE_TITLE_LENGTH;
}

export function selectAwaitedCommitments<Commitment extends { readonly direction: string | null }>(
  commitments: readonly Commitment[],
): Commitment[] {
  return commitments.filter((commitment) => commitment.direction === AWAITED_DIRECTION);
}

function buildGroup<Todo, Commitment, Topic>(
  topic: Topic | null,
  todos: Todo[],
  awaited: Commitment[],
): TopicGroup<Todo, Commitment, Topic> {
  return { topic, todos, awaited, isEmpty: todos.length + awaited.length === 0 };
}

// @FollowsBlueprint core-view-projection
export function groupTodosByTopic<
  Todo extends TopicTodo,
  Commitment extends NamedCommitment,
  Topic extends CommitmentSorter,
>(
  todos: readonly Todo[],
  topics: readonly Topic[],
  awaitedCommitments: readonly Commitment[],
  today: string,
): TopicGroup<Todo, Commitment, Topic>[] {
  const shownTodos = todos.filter((todo) => isShownOnDay(todo, today)).toSorted(compareByDueDate);
  const commitmentsByPath = new Map(
    awaitedCommitments.map((commitment) => [commitment.path, commitment]),
  );
  const namedPaths = new Set(topics.flatMap((topic) => topic.commitmentPaths));
  const topicGroups = topics.map((topic) =>
    buildGroup(
      topic,
      shownTodos.filter((todo) => todo.topic === topic.page),
      topic.commitmentPaths
        .map((path) => commitmentsByPath.get(path))
        .filter((commitment): commitment is Commitment => commitment !== undefined),
    ),
  );
  const looseGroup = buildGroup<Todo, Commitment, Topic>(
    null,
    shownTodos.filter((todo) => !topics.some((topic) => topic.page === todo.topic)),
    awaitedCommitments.filter((commitment) => !namedPaths.has(commitment.path)),
  );
  const isLooseGroupShown = topics.length === 0 || !looseGroup.isEmpty;
  return isLooseGroupShown ? [...topicGroups, looseGroup] : topicGroups;
}
