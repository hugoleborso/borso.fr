import { describe, expect, it } from 'vitest';
import { writeBoard } from './board-cache.core';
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
