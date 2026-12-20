import { isDraftReady } from '@domain/draft-status.core';
import { isLearning } from '@domain/proposal.core';
export interface CachedTodo {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  readonly dueDate?: string;
  readonly doneOn?: string;
}

export interface TodoPatch {
  readonly done?: boolean;
  readonly text?: string;
  readonly dueDate?: string | null;
}

function patchTodo<Todo extends CachedTodo>(todo: Todo, patch: TodoPatch, today: string): Todo {
  const doneOn = patch.done === undefined ? todo.doneOn : patch.done ? today : undefined;
  const dueDate = patch.dueDate === undefined ? todo.dueDate : (patch.dueDate ?? undefined);
  return {
    ...todo,
    done: patch.done ?? todo.done,
    text: patch.text ?? todo.text,
    dueDate,
    doneOn,
  };
}

// @FollowsBlueprint core-optimistic-overlay
export function applyTodoPatch<Todo extends CachedTodo>(
  todos: readonly Todo[],
  todoId: string,
  patch: TodoPatch,
  today: string,
): Todo[] {
  return todos.map((todo) => (todo.id === todoId ? patchTodo(todo, patch, today) : todo));
}

export function replaceTodo<Todo extends CachedTodo>(
  todos: readonly Todo[],
  todoId: string,
  replacement: Todo,
): Todo[] {
  return todos.map((todo) => (todo.id === todoId ? replacement : todo));
}

export function buildPendingTodo(
  temporaryId: string,
  text: string,
  dueDate: string | undefined,
  today: string,
): CachedTodo & { addedOn: string } {
  return { id: temporaryId, text: text.trim(), done: false, dueDate, addedOn: today };
}

export interface CachedSlugRecord {
  readonly slug: string;
  readonly status: string;
}

export function setStatusBySlug<Item extends CachedSlugRecord>(
  items: readonly Item[],
  slug: string,
  status: string,
): Item[] {
  return items.map((item) => (item.slug === slug ? { ...item, status } : item));
}

export type PendingCountKey = 'pendingProposalCount' | 'pendingLearningCount';

export function selectPendingCountKey(
  proposals: readonly { readonly slug: string; readonly category: string }[] | undefined,
  slug: string,
): PendingCountKey {
  const decided = (proposals ?? []).find((proposal) => proposal.slug === slug);
  return decided !== undefined && isLearning(decided)
    ? 'pendingLearningCount'
    : 'pendingProposalCount';
}

export function replaceBySlug<Item extends CachedSlugRecord>(
  items: readonly Item[],
  replacement: Item,
): Item[] {
  return items.map((item) => (item.slug === replacement.slug ? replacement : item));
}

export function removeBySlug<Item extends { readonly slug: string }>(
  items: readonly Item[],
  slug: string,
): Item[] {
  return items.filter((item) => item.slug !== slug);
}

export function removeByPath<Item extends { readonly path: string }>(
  items: readonly Item[],
  path: string,
): Item[] {
  return items.filter((item) => item.path !== path);
}

export function removeById<Item extends { readonly id: string }>(
  items: readonly Item[],
  itemId: string,
): Item[] {
  return items.filter((item) => item.id !== itemId);
}

export function insertAt<Item>(items: readonly Item[], index: number, item: Item): Item[] {
  return [...items.slice(0, index), item, ...items.slice(index)];
}

export function isKeptAfterSignOut(queryKey: readonly unknown[], sessionRoot: string): boolean {
  return queryKey[0] === sessionRoot;
}

export function selectReadyDraftCountDelta(status: string): number {
  return isDraftReady(status) ? 1 : -1;
}
