import { describe, expect, it } from 'vitest';
import { boardProposalSchema } from '../boards/boards.schema';
import { planSeedBoards } from './test-seed-boards.core';

const ID_LENGTH = 12;

function planBoards() {
  let drawn = 0;
  return planSeedBoards({
    proposedBefore: new Date('2027-01-17T12:00:00+01:00'),
    drawId: () => {
      drawn += 1;
      return `0b6f3c1e-6a53-4f0e-9d57-${String(drawn).padStart(ID_LENGTH, '0')}`;
    },
    getMemberId: (pseudo) => `id of ${pseudo}`,
    getTaskId: (name) => `id of ${name}`,
  });
}

function listContents() {
  const { boards, boardVersions } = planBoards();
  return [...boards.map(({ draft }) => draft), ...boardVersions.map(({ content }) => content)];
}

// @FollowsBlueprint test-pure-unit
describe('the seeded boards', () => {
  it('are all boards the application lets a member propose', () => {
    expect(
      listContents().filter((content) => !boardProposalSchema.safeParse(content).success),
    ).toEqual([]);
  });

  it('hold the nine types of component between them', () => {
    const kinds = listContents().flatMap(({ components }) => components.map(({ kind }) => kind));
    expect(new Set(kinds).size).toBe(9);
  });

  it('were decided by an admin after their proposal, but for the one that waits', () => {
    const versions = planBoards().boardVersions.map((version) => [
      version.outcome,
      version.decidedBy,
      version.decidedAt === null ? null : version.decidedAt > version.submittedAt,
    ]);
    expect(versions).toEqual([
      ['accepted', 'id of Perceuse', true],
      ['accepted', 'id of Perceuse', true],
      [null, null, null],
      ['refused', 'id of Perceuse', true],
    ]);
  });

  it('include one never proposed', () => {
    const { boards, boardVersions } = planBoards();
    const proposedIds = new Set(boardVersions.map(({ boardId }) => boardId));
    expect(boards.filter(({ id }) => !proposedIds.has(id))).toMatchObject([
      { authorId: 'id of Grand Daron' },
    ]);
  });
});
