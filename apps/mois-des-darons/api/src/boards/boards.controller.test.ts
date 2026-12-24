import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Browser,
  FIRST_ADMIN_PSEUDO,
  type MemberSnapshot,
  readRefusal,
  signUpAs,
} from '../../../test/account-utils';
import { buildBars, buildBoardContent, buildText } from '../../../test/board-content-utils';
import {
  askDecision,
  askDeletion,
  askProposal,
  askSave,
  createBoard,
  proposeBoard,
  readBoard,
  readBoardList,
  readDecidedBoard,
} from '../../../test/board-utils';
import { signUpAdmin } from '../../../test/competition-utils';
import {
  abortCommitsWritingTable,
  runSecondWhileFirstWaitsOnHold,
  truncateAllTables,
} from '../../../test/database-utils';
import { readWideEvents } from '../../../test/wide-event-utils';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { boardTable, boardVersionTable } from '../database/schema';

const sentry = vi.hoisted(() => ({ captureException: vi.fn() }));

vi.mock('@sentry/aws-serverless', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...sentry,
}));

const DECEMBER = '2026-12-28T10:00:00+01:00';
const UNKNOWN_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const FIRST = buildBoardContent({ name: 'Pantoufle dort-il ?' });
const SECOND = buildBoardContent({ name: 'Pantoufle court-il ?', components: [buildBars()] });

async function setUpBoard() {
  const author = await signUpAs('Pantoufle');
  const admin = await signUpAdmin('Moustache');
  const member = await signUpAs('Bricole');
  for (const { browser } of [author, admin, member]) await browser.moveClock(DECEMBER);
  return { author, admin, member, board: await createBoard(author.browser, FIRST) };
}

async function setUpPublishedBoard() {
  const setUp = await setUpBoard();
  const versionId = await proposeBoard(setUp.author.browser, setUp.board.id, FIRST);
  await askDecision(setUp.admin.browser, versionId, true);
  return { ...setUp, versionId };
}

function describeMember({ id, pseudo }: MemberSnapshot, goalPoints: number | null) {
  return { id, pseudo, goalPoints };
}

async function readOnlyBoard(browser: Browser) {
  const { boards } = await readBoardList(browser);
  expect(boards).toHaveLength(1);
  return boards[0];
}

async function readListText(browser: Browser): Promise<string> {
  return await (await browser.request('GET', '/api/boards')).text();
}

function holdBoardRow(boardId: string) {
  return async (executor: DatabaseExecutor) =>
    await executor
      .select({ id: boardTable.id })
      .from(boardTable)
      .where(eq(boardTable.id, boardId))
      .for('update');
}

async function listOutcomes(): Promise<readonly (string | null)[]> {
  const rows = await getDatabase()
    .select({ outcome: boardVersionTable.outcome })
    .from(boardVersionTable)
    .orderBy(boardVersionTable.outcome);
  return rows.map(({ outcome }) => outcome);
}

async function expectRefusal(response: Response, status: number, code: string): Promise<void> {
  expect(response.status).toBe(status);
  expect(await readRefusal(response)).toBe(code);
}

beforeEach(async () => {
  await truncateAllTables();
  sentry.captureException.mockClear();
});

// @FollowsBlueprint test-back-e2e
describe('composing a board', () => {
  it('creates a draft its author reads back, and nobody else', async () => {
    const { author, admin, member, board } = await setUpBoard();
    expect(board).toEqual({
      id: board.id,
      author: { memberId: author.member.id, pseudo: 'Pantoufle' },
      published: null,
      waiting: null,
      draft: FIRST,
      isLastVersionRefused: false,
    });
    expect(await readOnlyBoard(author.browser)).toEqual(board);
    for (const { browser } of [admin, member]) {
      expect(await readListText(browser)).not.toContain(FIRST.name);
      expect((await readBoardList(browser)).boards).toEqual([]);
    }
  });

  it('keeps the last save, and leaves every other board as it was', async () => {
    const { author, board } = await setUpBoard();
    const other = await createBoard(author.browser, buildBoardContent({ name: 'Autre' }));
    expect((await readBoard(await askSave(author.browser, board.id, SECOND))).draft).toEqual(
      SECOND,
    );
    const { boards } = await readBoardList(author.browser);
    expect(new Map(boards.map(({ id, draft }) => [id, draft?.name]))).toEqual(
      new Map([
        [board.id, SECOND.name],
        [other.id, 'Autre'],
      ]),
    );
  });

  it('refuses what the rules of a component do not allow, and changes nothing', async () => {
    const { author, board } = await setUpBoard();
    const tooSmall = buildBoardContent({ components: [buildBars({ cells: 1 })] });
    await expectRefusal(
      await askSave(author.browser, board.id, tooSmall),
      400,
      'value-out-of-range',
    );
    await expectRefusal(
      await author.browser.request('POST', '/api/boards', tooSmall),
      400,
      'value-out-of-range',
    );
    await expectRefusal(
      await askSave(author.browser, 'pantoufle', SECOND),
      400,
      'value-out-of-range',
    );
    expect(await readOnlyBoard(author.browser)).toEqual(board);
  });
});

describe('the list of the boards', () => {
  it('names every member oldest first, even one with neither a goal nor a success', async () => {
    const { author, admin, member } = await setUpBoard();
    await author.browser.request('PUT', '/api/me/goal', { goalPoints: 300 });
    expect((await readBoardList(member.browser)).members).toEqual([
      describeMember(author.member, 300),
      describeMember(admin.member, null),
      describeMember(member.member, null),
    ]);
    expect(await readListText(member.browser)).not.toMatch(/isAdmin|username/u);
  });

  it('leaves a board that no longer reads out, reports it, and keeps the others', async () => {
    const { author, member } = await setUpPublishedBoard();
    const broken = await createBoard(author.browser, SECOND);
    for (const draft of ['{"name":"x","components":[{"kind":"gauge"}]}', 'not json']) {
      sentry.captureException.mockClear();
      await getDatabase().update(boardTable).set({ draft }).where(eq(boardTable.id, broken.id));
      expect((await readOnlyBoard(author.browser))?.draft).toEqual(FIRST);
      expect(sentry.captureException.mock.calls).toEqual([
        [expect.objectContaining({ name: 'UnreadableBoardError', boardId: broken.id })],
      ]);
    }
    expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);
  });
});

describe('proposing a board', () => {
  it('saves and freezes what the author had on screen, and shows it to them and the admins alone', async () => {
    const { author, admin, member, board } = await setUpBoard();
    const versionId = await proposeBoard(author.browser, board.id, SECOND);
    expect(await readOnlyBoard(author.browser)).toMatchObject({
      draft: SECOND,
      waiting: { versionId, content: SECOND },
      published: null,
    });
    expect(await readOnlyBoard(admin.browser)).toMatchObject({
      draft: null,
      waiting: { versionId, content: SECOND },
    });
    expect((await readBoardList(member.browser)).boards).toEqual([]);
    expect(await readListText(member.browser)).not.toContain(SECOND.name);
  });

  it('needs a name and a component', async () => {
    const { author, board } = await setUpBoard();
    for (const content of [buildBoardContent({ name: ' ' }), buildBoardContent({ components: [] })])
      await expectRefusal(
        await askProposal(author.browser, board.id, content),
        400,
        'value-out-of-range',
      );
    expect(await listOutcomes()).toEqual([]);
  });

  it('replaces the copy that waits, which no admin can decide any more', async () => {
    const { author, admin, board } = await setUpBoard();
    const replacedId = await proposeBoard(author.browser, board.id, FIRST);
    const versionId = await proposeBoard(author.browser, board.id, SECOND);
    expect((await readOnlyBoard(admin.browser))?.waiting).toEqual({ versionId, content: SECOND });
    await expectRefusal(
      await askDecision(admin.browser, replacedId, true),
      409,
      'board-version-decided',
    );
    expect(await listOutcomes()).toEqual(['replaced', null]);
  });

  it('saves the proposal once when the first commit loses a conflict', async () => {
    const { author, board } = await setUpBoard();
    const removeSimulatedConflict = await abortCommitsWritingTable('board_version', 1);
    try {
      expect((await askProposal(author.browser, board.id)).status).toBe(201);
    } finally {
      await removeSimulatedConflict();
    }
    expect(await listOutcomes()).toEqual([null]);
  });
});

describe('deciding on a board', () => {
  it('publishes an accepted copy to every member', async () => {
    const { author, admin, member, board } = await setUpBoard();
    const versionId = await proposeBoard(author.browser, board.id, FIRST);
    const response = await askDecision(admin.browser, versionId, true);
    expect(response.status).toBe(200);
    expect(await readDecidedBoard(response)).toMatchObject({ published: FIRST, waiting: null });
    expect(await readOnlyBoard(member.browser)).toMatchObject({
      author: { pseudo: 'Pantoufle' },
      published: FIRST,
      waiting: null,
      draft: null,
    });
  });

  it('takes a refused board nobody published away from the admin, and tells the author', async () => {
    const { author, admin, board } = await setUpBoard();
    const versionId = await proposeBoard(author.browser, board.id, FIRST);
    expect(await readDecidedBoard(await askDecision(admin.browser, versionId, false))).toBeNull();
    expect((await readBoardList(admin.browser)).boards).toEqual([]);
    expect(await readOnlyBoard(author.browser)).toMatchObject({
      waiting: null,
      draft: FIRST,
      isLastVersionRefused: true,
    });
  });

  it('never moves the published copy while its author edits, proposes and is refused', async () => {
    const { author, admin, member, board } = await setUpPublishedBoard();
    await askSave(author.browser, board.id, SECOND);
    expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);
    const versionId = await proposeBoard(author.browser, board.id, SECOND);
    expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);
    await askDecision(admin.browser, versionId, false);
    expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);
    expect(await readOnlyBoard(author.browser)).toMatchObject({
      published: FIRST,
      draft: SECOND,
      isLastVersionRefused: true,
    });
  });

  it('replaces the published copy once an admin accepts a later one', async () => {
    const { author, admin, member, board } = await setUpPublishedBoard();
    const versionId = await proposeBoard(author.browser, board.id, SECOND);
    await askDecision(admin.browser, versionId, true);
    expect((await readOnlyBoard(member.browser))?.published).toEqual(SECOND);
    expect(await listOutcomes()).toEqual(['accepted', 'replaced']);
  });

  it('leaves the published copy of another board alone', async () => {
    const { author, admin, member } = await setUpPublishedBoard();
    const other = await createBoard(author.browser, SECOND);
    await askDecision(admin.browser, await proposeBoard(author.browser, other.id, SECOND), true);
    const { boards } = await readBoardList(member.browser);
    expect(boards.map(({ published }) => published?.name)).toEqual([SECOND.name, FIRST.name]);
  });

  it('lets an admin accept their own board', async () => {
    const { browser } = await signUpAs(FIRST_ADMIN_PSEUDO);
    const board = await createBoard(browser);
    const versionId = await proposeBoard(browser, board.id);
    expect(await readDecidedBoard(await askDecision(browser, versionId, true))).toMatchObject({
      published: buildBoardContent(),
      draft: buildBoardContent(),
    });
  });

  it('refuses a member, the author included, a second decision and a copy nobody sent', async () => {
    const { author, admin, member, board } = await setUpBoard();
    const versionId = await proposeBoard(author.browser, board.id);
    for (const { browser } of [author, member]) {
      await expectRefusal(await askDecision(browser, versionId, true), 403, 'admin-required');
    }
    await askDecision(admin.browser, versionId, true);
    for (const isAccepted of [true, false]) {
      await expectRefusal(
        await askDecision(admin.browser, versionId, isAccepted),
        409,
        'board-version-decided',
      );
    }
    expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);
    await expectRefusal(
      await askDecision(admin.browser, UNKNOWN_ID, true),
      409,
      'board-version-decided',
    );
  });
});

describe('deleting a board', () => {
  it('takes its copies with it, and leaves the other boards', async () => {
    const { author, board } = await setUpBoard();
    const other = await createBoard(author.browser, SECOND);
    await proposeBoard(author.browser, board.id);
    await proposeBoard(author.browser, other.id);
    expect((await askDeletion(author.browser, board.id)).status).toBe(204);
    expect((await readOnlyBoard(author.browser))?.id).toBe(other.id);
    expect(await listOutcomes()).toEqual([null]);
  });

  it('is refused once a copy is published', async () => {
    const { author, board } = await setUpPublishedBoard();
    await expectRefusal(await askDeletion(author.browser, board.id), 409, 'board-published');
    expect((await readOnlyBoard(author.browser))?.published).toEqual(FIRST);
  });
});

describe('the board of somebody else', () => {
  it('answers a member and an admin alike as if it did not exist, and stays as it was', async () => {
    const { author, admin, member, board } = await setUpBoard();
    for (const { browser } of [admin, member]) {
      for (const response of [
        await askSave(browser, board.id, SECOND),
        await askProposal(browser, board.id, SECOND),
        await askDeletion(browser, board.id),
      ]) {
        await expectRefusal(response, 404, 'board-not-found');
      }
    }
    await expectRefusal(await askSave(author.browser, UNKNOWN_ID, SECOND), 404, 'board-not-found');
    expect(await readOnlyBoard(author.browser)).toEqual(board);
  });
});

describe('two writes at the same instant', () => {
  it('lets one of two decisions through', async () => {
    const { author, admin, member, board } = await setUpBoard();
    const second = await signUpAdmin('Tondeuse');
    const versionId = await proposeBoard(author.browser, board.id);
    const [acceptance, refusal] = await runSecondWhileFirstWaitsOnHold(
      holdBoardRow(board.id),
      async () => await askDecision(admin.browser, versionId, true),
      async () => await askDecision(second.browser, versionId, false),
    );
    expect(acceptance.status).toBe(200);
    await expectRefusal(refusal, 409, 'board-version-decided');
    expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);
  });

  it('keeps one copy waiting when an author proposes from two devices', async () => {
    const { author, board } = await setUpBoard();
    const [first, second] = await runSecondWhileFirstWaitsOnHold(
      holdBoardRow(board.id),
      async () => await askProposal(author.browser, board.id, FIRST),
      async () => await askProposal(author.browser, board.id, SECOND),
    );
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(await readOnlyBoard(author.browser)).toMatchObject({
      draft: SECOND,
      waiting: { content: SECOND },
    });
    expect(await listOutcomes()).toEqual(['replaced', null]);
  });

  it('never publishes a copy its author is replacing, and keeps one that was accepted first', async () => {
    const { author, admin, board } = await setUpBoard();
    const versionId = await proposeBoard(author.browser, board.id, FIRST);
    const [proposal, lateDecision] = await runSecondWhileFirstWaitsOnHold(
      holdBoardRow(board.id),
      async () => await askProposal(author.browser, board.id, SECOND),
      async () => await askDecision(admin.browser, versionId, true),
    );
    await expectRefusal(lateDecision, 409, 'board-version-decided');
    const { waiting } = await readBoard(proposal);
    const [decision, nextProposal] = await runSecondWhileFirstWaitsOnHold(
      holdBoardRow(board.id),
      async () => await askDecision(admin.browser, waiting?.versionId ?? '', true),
      async () => await askProposal(author.browser, board.id, FIRST),
    );
    expect([decision.status, nextProposal.status]).toEqual([200, 201]);
    expect(await readOnlyBoard(author.browser)).toMatchObject({
      published: SECOND,
      waiting: { content: FIRST },
    });
    expect(await listOutcomes()).toEqual(['accepted', 'replaced', null]);
  });

  it('never deletes a board an admin has just published, nor publishes a deleted one', async () => {
    const { author, admin, board } = await setUpBoard();
    const versionId = await proposeBoard(author.browser, board.id);
    const [acceptance, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdBoardRow(board.id),
      async () => await askDecision(admin.browser, versionId, true),
      async () => await askDeletion(author.browser, board.id),
    );
    expect(acceptance.status).toBe(200);
    await expectRefusal(deletion, 409, 'board-published');

    const other = await createBoard(author.browser, SECOND);
    const otherVersionId = await proposeBoard(author.browser, other.id, SECOND);
    const [firstDeletion, lateAcceptance] = await runSecondWhileFirstWaitsOnHold(
      holdBoardRow(other.id),
      async () => await askDeletion(author.browser, other.id),
      async () => await askDecision(admin.browser, otherVersionId, true),
    );
    expect(firstDeletion.status).toBe(204);
    await expectRefusal(lateAcceptance, 409, 'board-version-decided');
    expect(await listOutcomes()).toEqual(['accepted']);
  });
});

describe('the lines a board writes', () => {
  it('tell the board, the copy and the outcome, and never a word of what it says', async () => {
    const { author, admin } = await setUpBoard();
    const content = buildBoardContent({ name: 'Nomsecret', components: [buildText()] });
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const { id } = await createBoard(author.browser, content);
    const versionId = await proposeBoard(author.browser, id, content);
    await askDecision(admin.browser, versionId, true);
    await readBoardList(author.browser);
    const lines = write.mock.calls.map(([line]) => String(line));
    const events = readWideEvents(write);
    write.mockRestore();
    expect(events).toMatchObject([
      { 'board.id': id, 'board.component_count': 1 },
      { 'board.id': id, 'board.version_id': versionId, 'product.events': ['board_proposed'] },
      {
        'board.id': id,
        'board.version_id': versionId,
        'board.outcome': 'accepted',
        'product.events': ['board_decided'],
      },
      { 'board.listed': 2, 'board.unreadable': 0, 'board.conflicting_versions': 0 },
    ]);
    expect(lines).toContain('{"event":"board_proposed"}\n');
    expect(lines).toContain('{"event":"board_decided","outcome":"accepted"}\n');
    expect(lines.join('')).not.toMatch(/Nomsecret|Enquête/u);
  });
});
