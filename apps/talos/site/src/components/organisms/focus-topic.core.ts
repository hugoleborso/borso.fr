import { foldForSearch } from '@domain/search.core';

export interface TitledItem {
  readonly title: string;
}

export interface PagedTopic extends TitledItem {
  readonly page: string;
}

export interface MatchedFocusItem<Item, Topic> {
  readonly item: Item;
  readonly topic: Topic | null;
}

export interface TopicTodo {
  readonly done: boolean;
  readonly topic?: string;
}

const FOCUS_ROW_LIMIT = 3;

function foldTitle(title: string): string {
  return foldForSearch(title.trim());
}

function hasTitle(item: TitledItem): boolean {
  return item.title.trim() !== '';
}

// @FollowsBlueprint core-view-projection
export function matchFocusTopics<Item extends TitledItem, Topic extends PagedTopic>(
  items: readonly Item[],
  topics: readonly Topic[],
): MatchedFocusItem<Item, Topic>[] {
  return items
    .filter(hasTitle)
    .slice(0, FOCUS_ROW_LIMIT)
    .map((item) => ({
      item,
      topic: topics.find((topic) => foldTitle(topic.title) === foldTitle(item.title)) ?? null,
    }));
}

export function selectTopicOpenTodos<Todo extends TopicTodo>(
  topicPage: string,
  todos: readonly Todo[],
): Todo[] {
  return todos.filter((todo) => !todo.done && todo.topic === topicPage);
}
