import { describe, expect, it } from 'vitest';
import { EMPTY_TASK_PROPOSAL, readTaskProposal } from './propose-task-form.core';

// @FollowsBlueprint test-pure-unit
describe('readTaskProposal', () => {
  it('trims the words and starts from a task done once', () => {
    const typed = { ...EMPTY_TASK_PROPOSAL, title: ' Trier ses papiers ', detail: ' Tous ' };
    expect(readTaskProposal(typed)).toEqual({
      title: 'Trier ses papiers',
      detail: 'Tous',
      limit: 'once',
    });
  });

  it.each([
    ['no title', { title: '  ' }],
    ['a title over 80 characters', { title: 'a'.repeat(81) }],
    ['a detail over 500 characters', { title: 'a', detail: 'a'.repeat(501) }],
  ])('refuses %s', (_case, change) => {
    expect(readTaskProposal({ ...EMPTY_TASK_PROPOSAL, ...change })).toBeNull();
  });

  it('takes the longest title and detail the API takes', () => {
    const longest = { title: 'a'.repeat(80), detail: 'a'.repeat(500), limit: 'weekly' } as const;
    expect(readTaskProposal(longest)).toEqual(longest);
  });
});
