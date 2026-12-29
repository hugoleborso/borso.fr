import { describe, expect, it } from 'vitest';
import { EMPTY_TASK_PROPOSAL, isProposalTyped, readTaskProposal } from './propose-task-form.core';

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

describe('isProposalTyped', () => {
  const sent = { title: 'Trier ses papiers', detail: 'Tous', limit: 'once' } as const;

  it('knows the proposal that was sent, whatever the spaces around it', () => {
    expect(isProposalTyped(sent, { ...sent, title: ' Trier ses papiers ' })).toBe(true);
  });

  it.each([
    { change: 'nothing was sent', attempt: undefined, typed: sent },
    { change: 'another title', attempt: sent, typed: { ...sent, title: 'Trier ses photos' } },
    { change: 'another detail', attempt: sent, typed: { ...sent, detail: '' } },
    { change: 'another limit', attempt: sent, typed: { ...sent, limit: 'weekly' } as const },
    { change: 'an emptied form', attempt: undefined, typed: EMPTY_TASK_PROPOSAL },
  ])('tells it from $change', ({ attempt, typed }) => {
    expect(isProposalTyped(attempt, typed)).toBe(false);
  });
});
