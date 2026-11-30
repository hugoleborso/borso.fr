/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

const TODO_LIST_CHOICE_KEY = 'talos.todo-list-choice';

export function readKeptTodoListChoice(): string | null {
  return deviceStorage.getItem(TODO_LIST_CHOICE_KEY);
}

export function didKeepTodoListChoice(choice: string): boolean {
  return deviceStorage.setItem(TODO_LIST_CHOICE_KEY, choice);
}
