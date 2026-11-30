import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { didKeepTodoListChoice, readKeptTodoListChoice } from './todo-list-choice.adapter';

function refuse(): never {
  throw new Error('storage denied');
}

describe('the kept choice of todo list', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is absent on a device that never chose', () => {
    expect(readKeptTodoListChoice()).toBeNull();
  });

  it('is read back from the device once kept', () => {
    expect(didKeepTodoListChoice('work')).toBe(true);
    expect(localStorage.getItem('talos.todo-list-choice')).toBe('work');
    expect(readKeptTodoListChoice()).toBe('work');
  });

  it('reads nothing and keeps nothing when the storage throws on use', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    expect(readKeptTodoListChoice()).toBeNull();
    expect(didKeepTodoListChoice('work')).toBe(false);
  });
});
