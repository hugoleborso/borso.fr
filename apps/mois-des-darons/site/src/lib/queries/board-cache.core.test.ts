import { describe, expect, it } from 'vitest';
import {
  findDraft,
  removeBoard,
  settleAttempt,
  startAttempt,
  writeBoard,
  writeDraft,
} from './board-cache.core';
import type { Board } from './boards.queries';

const MEMBERS = [{ id: 'm1', pseudo: 'Pantoufle', goalPoints: null }];
const DRAFT: Board = {
  id: 'draft',
  author: { memberId: 'm1', pseudo: 'Pantoufle' },
  published: null,
  waiting: null,
  draft: { name: 'Pantoufle dort-il ?', components: [] },
  isLastVersionRefused: false,
};
const OTHER: Board = { ...DRAFT, id: 'other' };

// @FollowsBlueprint test-pure-unit
describe('writeBoard', () => {
  it('puts a new board first and keeps the members', () => {
    expect(writeBoard({ boards: [OTHER], members: MEMBERS }, DRAFT)).toEqual({
      boards: [DRAFT, OTHER],
      members: MEMBERS,
    });
  });

  it('replaces a known board where it stands', () => {
    const renamed: Board = { ...DRAFT, draft: { name: 'Il dort', components: [] } };
    expect(writeBoard({ boards: [OTHER, DRAFT], members: MEMBERS }, renamed)).toEqual({
      boards: [OTHER, renamed],
      members: MEMBERS,
    });
  });

  it('writes nothing when no list was read yet', () => {
    expect(writeBoard(undefined, DRAFT)).toBeUndefined();
  });
});

describe('removeBoard', () => {
  it('takes out that board alone', () => {
    expect(removeBoard({ boards: [OTHER, DRAFT], members: MEMBERS }, 'draft')).toEqual({
      boards: [OTHER],
      members: MEMBERS,
    });
    expect(removeBoard(undefined, 'draft')).toBeUndefined();
  });
});

describe('the draft of a board', () => {
  const known = { boards: [OTHER, DRAFT], members: MEMBERS };
  const renamed = { name: 'Il dort', components: [] };

  it('is read and written on its own board', () => {
    expect(findDraft(known, 'draft')).toBe(DRAFT.draft);
    expect(writeDraft(known, 'draft', renamed)).toEqual({
      boards: [OTHER, { ...DRAFT, draft: renamed }],
      members: MEMBERS,
    });
  });

  it('is nowhere when the board or the list is unknown', () => {
    expect(findDraft(known, 'gone')).toBeNull();
    expect(findDraft(undefined, 'draft')).toBeNull();
    expect(writeDraft(undefined, 'draft', renamed)).toBeUndefined();
  });
});

describe('a draft that is not saved yet', () => {
  const stored = { name: 'Dort-il ?', components: [] };
  const first = {
    attemptId: 'first',
    content: { name: 'Il dort', components: [] },
    request: 'save' as const,
  };
  const second = {
    attemptId: 'second',
    content: { name: 'Il ronfle', components: [] },
    request: 'propose' as const,
  };
  const waiting = startAttempt(null, first, stored);

  it('remembers what the server holds, which is what the screen showed before it', () => {
    expect(waiting).toEqual({ ...first, stored, failure: null });
    expect(startAttempt(undefined, first, null)).toEqual({ ...first, stored: null, failure: null });
  });

  it('never takes an earlier one still on its way for what the server holds', () => {
    expect(startAttempt(waiting, second, first.content)).toEqual({
      ...second,
      stored,
      failure: null,
    });
  });

  it('starts from the screen again once the earlier one failed', () => {
    const failed = { ...waiting, failure: 'offline' };
    expect(startAttempt(failed, second, DRAFT.draft)).toEqual({
      ...second,
      stored: DRAFT.draft,
      failure: null,
    });
  });

  it('is forgotten once saved, and stays forgotten', () => {
    expect(settleAttempt(waiting, 'first', first.content)).toBeNull();
    expect(settleAttempt(null, 'first', first.content)).toBeNull();
    expect(settleAttempt(undefined, 'first', first.content)).toBeNull();
  });

  it('outlives the save of an earlier one, which is now what the server holds', () => {
    const later = startAttempt(waiting, second, first.content);
    expect(settleAttempt(later, 'first', first.content)).toEqual({
      ...later,
      stored: first.content,
    });
  });
});
