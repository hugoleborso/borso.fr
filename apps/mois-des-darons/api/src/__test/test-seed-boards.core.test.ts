import type { BoardContent } from '@domain/board.types';
import { describe, expect, it } from 'vitest';
import {
  buildBars,
  buildCrossing,
  buildLine,
  buildNumber,
  buildText,
} from '../../../test/board-content-utils';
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

function hideIds({ name, components }: BoardContent) {
  return { name, components: components.map((component) => ({ ...component, id: 'any' })) };
}

// @FollowsBlueprint test-pure-unit
describe('the seeded boards', () => {
  it('are all boards the application lets a member propose', () => {
    expect(
      listContents().filter((content) => !boardProposalSchema.safeParse(content).success),
    ).toEqual([]);
  });

  it('ask the questions the friends would, about the members and the tasks of the month', () => {
    const { boards, boardVersions } = planBoards();
    const aboutPantoufle = {
      filters: [
        { dimension: 'member', values: ['id of Pantoufle'] },
        { dimension: 'task', values: ['id of bedtime'] },
      ],
    } as const;
    const inquiry = [
      buildText({ text: 'Enquête sur un homme fatigué' }),
      buildNumber({ title: 'Couchers avant 23 h', measure: 'successes', ...aboutPantoufle }),
      buildBars({ x: 'weekday', y: 'successes', ...aboutPantoufle }),
    ];
    const everyHour = buildCrossing({
      title: 'Les heures de chacun',
      cells: 4,
      slider: { dimension: 'weekday', mode: 'only' },
    });
    const praise = {
      name: 'Tondeuse, le meilleur de nous tous',
      components: [
        buildText({ cells: 2, text: 'Les chiffres ne mentent pas' }),
        buildBars({
          cells: 4,
          filters: [{ dimension: 'member', values: ['id of Tondeuse'] }],
        }),
      ],
    };
    const early = {
      name: 'Lève-tôt et couche-tard',
      components: [buildLine({ x: 'hour', y: 'successes', color: null, isCumulative: false })],
    };
    expect([1, 3, 4].map((index) => hideIds(boards[index]!.draft))).toEqual(
      [{ name: 'Pantoufle dort enfin', components: inquiry }, praise, early].map(hideIds),
    );
    expect([1, 3].map((index) => hideIds(boardVersions[index]!.content))).toEqual(
      [{ name: 'Pantoufle dort-il ?', components: [...inquiry, everyHour] }, praise].map(hideIds),
    );
  });

  it('hold the nine types of component between them', () => {
    const kinds = listContents().flatMap(({ components }) => components.map(({ kind }) => kind));
    expect(new Set(kinds).size).toBe(9);
  });

  it('were proposed an hour after their creation', () => {
    const { boards, boardVersions } = planBoards();
    const creationById = new Map(boards.map(({ id, createdAt }) => [id, createdAt.getTime()]));
    const delays = boardVersions.map(
      ({ boardId, submittedAt }) => submittedAt.getTime() - (creationById.get(boardId) ?? 0),
    );
    expect(delays).toEqual(Array(4).fill(3_600_000));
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
