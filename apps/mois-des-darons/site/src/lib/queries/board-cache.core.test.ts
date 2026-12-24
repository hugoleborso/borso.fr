import { describe, expect, it } from 'vitest';
import {
  failUnsaved,
  findDraft,
  forgetUnsaved,
  removeBoard,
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
  const unsaved = {
    attemptId: 'last',
    content: { name: 'Il dort', components: [] },
    request: 'save' as const,
    failure: null,
  };

  it('is settled by its last attempt only', () => {
    expect(forgetUnsaved(unsaved, 'last')).toBeNull();
    expect(forgetUnsaved(unsaved, 'earlier')).toBe(unsaved);
    expect(failUnsaved(unsaved, 'last', 'offline')).toEqual({ ...unsaved, failure: 'offline' });
    expect(failUnsaved(unsaved, 'earlier', 'offline')).toBe(unsaved);
  });

  it('stays settled once it is', () => {
    expect(forgetUnsaved(undefined, 'last')).toBeUndefined();
    expect(failUnsaved(null, 'last', 'offline')).toBeNull();
  });
});
