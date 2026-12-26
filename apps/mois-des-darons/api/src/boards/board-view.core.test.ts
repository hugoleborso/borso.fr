import { describe, expect, it } from 'vitest';
import { buildBoardContent } from '../../../test/board-content-utils';
import {
  type BoardReader,
  projectBoard,
  projectBoardList,
  type StoredBoard,
  type StoredVersion,
} from './board-view.core';

const AUTHOR: BoardReader = { memberId: 'pantoufle', isAdmin: false };
const ADMIN: BoardReader = { memberId: 'moustache', isAdmin: true };
const MEMBER: BoardReader = { memberId: 'bricole', isAdmin: false };

const DRAFT = buildBoardContent({ name: 'Brouillon' });
const PUBLISHED = buildBoardContent({ name: 'Publié' });
const WAITING = buildBoardContent({ name: 'En attente' });
const REFUSED = buildBoardContent({ name: 'Refusé' });

const BOARD: StoredBoard = {
  id: 'board-1',
  authorId: 'pantoufle',
  authorPseudo: 'Pantoufle',
  draft: DRAFT,
};

function buildVersion(overrides: Partial<StoredVersion> = {}): StoredVersion {
  return {
    id: 'version-1',
    boardId: 'board-1',
    content: WAITING,
    submittedAt: new Date('2027-01-10T10:00:00Z'),
    outcome: null,
    ...overrides,
  };
}

const ACCEPTED_VERSION = buildVersion({
  id: 'version-accepted',
  content: PUBLISHED,
  outcome: 'accepted',
});
const REFUSED_VERSION = buildVersion({
  id: 'version-refused',
  content: REFUSED,
  outcome: 'refused',
  submittedAt: new Date('2027-01-11T10:00:00Z'),
});
const WAITING_VERSION = buildVersion({
  id: 'version-waiting',
  submittedAt: new Date('2027-01-12T10:00:00Z'),
});

function isRefusalShown(versions: readonly StoredVersion[], reader: BoardReader = AUTHOR): boolean {
  const reading = projectBoard(BOARD, versions, reader);
  return reading.kind === 'visible' && reading.board.isLastVersionRefused;
}

function countConflicts(versions: readonly StoredVersion[]): number {
  return projectBoardList([BOARD], versions, AUTHOR).conflictingCount;
}

// @FollowsBlueprint test-pure-unit
describe('projectBoard', () => {
  it('gives the author the three faces of their board', () => {
    expect(projectBoard(BOARD, [ACCEPTED_VERSION, WAITING_VERSION], AUTHOR)).toEqual({
      kind: 'visible',
      board: {
        id: 'board-1',
        author: { memberId: 'pantoufle', pseudo: 'Pantoufle' },
        published: PUBLISHED,
        waiting: { versionId: 'version-waiting', content: WAITING },
        draft: DRAFT,
        isLastVersionRefused: false,
      },
    });
  });

  it('gives an admin the published and the waiting copies, never the draft', () => {
    expect(projectBoard(BOARD, [ACCEPTED_VERSION, WAITING_VERSION], ADMIN)).toMatchObject({
      board: {
        published: PUBLISHED,
        waiting: { versionId: 'version-waiting', content: WAITING },
        draft: null,
      },
    });
  });

  it('gives any other member the published copy alone', () => {
    expect(projectBoard(BOARD, [ACCEPTED_VERSION, WAITING_VERSION], MEMBER)).toMatchObject({
      board: { published: PUBLISHED, waiting: null, draft: null },
    });
  });

  it('hides a waiting board from a member, and a draft from an admin too', () => {
    expect(projectBoard(BOARD, [WAITING_VERSION], MEMBER)).toEqual({ kind: 'hidden' });
    expect(projectBoard(BOARD, [WAITING_VERSION], ADMIN).kind).toBe('visible');
    expect(projectBoard(BOARD, [], ADMIN)).toEqual({ kind: 'hidden' });
    expect(projectBoard(BOARD, [REFUSED_VERSION], ADMIN)).toEqual({ kind: 'hidden' });
    expect(projectBoard(BOARD, [], AUTHOR)).toMatchObject({
      board: { published: null, waiting: null, draft: DRAFT },
    });
  });

  it('leaves the copies of the other boards out', () => {
    const foreign = { ...ACCEPTED_VERSION, boardId: 'board-2' };
    expect(projectBoard(BOARD, [foreign], MEMBER)).toEqual({ kind: 'hidden' });
  });

  it('is unreadable once its draft or a copy it shows no longer reads', () => {
    const unreadable = { kind: 'unreadable' };
    expect(projectBoard({ ...BOARD, draft: null }, [ACCEPTED_VERSION], MEMBER)).toEqual(unreadable);
    expect(projectBoard(BOARD, [{ ...ACCEPTED_VERSION, content: null }], MEMBER)).toEqual(
      unreadable,
    );
    expect(projectBoard(BOARD, [{ ...WAITING_VERSION, content: null }], MEMBER)).toEqual(
      unreadable,
    );
    expect(projectBoard(BOARD, [{ ...REFUSED_VERSION, content: null }], AUTHOR).kind).toBe(
      'visible',
    );
  });
});

describe('the refusal of the last copy', () => {
  it('shows to the author, and to nobody else', () => {
    expect(isRefusalShown([REFUSED_VERSION])).toBe(true);
    expect(isRefusalShown([ACCEPTED_VERSION, REFUSED_VERSION])).toBe(true);
    expect(isRefusalShown([ACCEPTED_VERSION, REFUSED_VERSION], ADMIN)).toBe(false);
  });

  it('goes away once the author proposes again, or has a later copy accepted', () => {
    expect(isRefusalShown([REFUSED_VERSION, WAITING_VERSION])).toBe(false);
    const acceptedLater = { ...ACCEPTED_VERSION, submittedAt: WAITING_VERSION.submittedAt };
    expect(isRefusalShown([REFUSED_VERSION, acceptedLater])).toBe(false);
    const refusedAtOnce = { ...REFUSED_VERSION, submittedAt: ACCEPTED_VERSION.submittedAt };
    expect(isRefusalShown([refusedAtOnce, ACCEPTED_VERSION])).toBe(false);
  });

  it('is not there when nothing was refused', () => {
    expect(isRefusalShown([])).toBe(false);
    expect(isRefusalShown([ACCEPTED_VERSION])).toBe(false);
  });
});

describe('projectBoardList', () => {
  it('lists the boards the reader sees, and names the unreadable ones apart', () => {
    const broken = { ...BOARD, id: 'board-broken', draft: null };
    const foreignDraft = { ...BOARD, id: 'board-draft', authorId: 'moustache' };
    const { boards, unreadableIds } = projectBoardList([broken, foreignDraft, BOARD], [], AUTHOR);
    expect(boards.map(({ id }) => id)).toEqual(['board-1']);
    expect(unreadableIds).toEqual(['board-broken']);
  });

  it('counts the boards with two waiting or two published copies, each once', () => {
    expect(countConflicts([ACCEPTED_VERSION, WAITING_VERSION])).toBe(0);
    expect(countConflicts([REFUSED_VERSION, REFUSED_VERSION])).toBe(0);
    expect(countConflicts([WAITING_VERSION, { ...WAITING_VERSION, boardId: 'board-2' }])).toBe(0);
    expect(countConflicts([WAITING_VERSION, WAITING_VERSION])).toBe(1);
    expect(
      countConflicts([ACCEPTED_VERSION, ACCEPTED_VERSION, WAITING_VERSION, WAITING_VERSION]),
    ).toBe(1);
  });
});
