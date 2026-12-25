import { z } from 'zod';
import { boardContentSchema } from '@api/boards/boards.schema';
import type { BoardContent } from '@domain/board.types';
import type { Browser } from './account-utils';
import { buildBoardContent } from './board-content-utils';

const boardSchema = z.strictObject({
  id: z.guid(),
  author: z.strictObject({ memberId: z.string(), pseudo: z.string() }),
  published: boardContentSchema.nullable(),
  waiting: z.strictObject({ versionId: z.guid(), content: boardContentSchema }).nullable(),
  draft: boardContentSchema.nullable(),
  isLastVersionRefused: z.boolean(),
});
const boardAnswerSchema = z.strictObject({ board: boardSchema });
const decisionAnswerSchema = z.strictObject({ board: boardSchema.nullable() });
const boardListSchema = z.strictObject({
  boards: z.array(boardSchema),
  members: z.array(
    z.strictObject({ id: z.string(), pseudo: z.string(), goalPoints: z.number().nullable() }),
  ),
});

export type BoardSnapshot = z.infer<typeof boardSchema>;

async function readJson(response: Response): Promise<unknown> {
  const body: unknown = await response.json();
  return body;
}

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export async function readBoard(response: Response): Promise<BoardSnapshot> {
  return boardAnswerSchema.parse(await readJson(response)).board;
}

export async function readDecidedBoard(response: Response): Promise<BoardSnapshot | null> {
  return decisionAnswerSchema.parse(await readJson(response)).board;
}

export async function readBoardList(browser: Browser) {
  return boardListSchema.parse(await readJson(await browser.request('GET', '/api/boards')));
}

export async function createBoard(
  browser: Browser,
  content: BoardContent = buildBoardContent(),
): Promise<BoardSnapshot> {
  return await readBoard(await browser.request('POST', '/api/boards', content));
}

export async function askSave(
  browser: Browser,
  boardId: string,
  content: unknown,
): Promise<Response> {
  return await browser.request('PUT', `/api/boards/${boardId}`, content);
}

export async function askProposal(
  browser: Browser,
  boardId: string,
  content: unknown = buildBoardContent(),
): Promise<Response> {
  return await browser.request('POST', `/api/boards/${boardId}/versions`, content);
}

export async function proposeBoard(
  browser: Browser,
  boardId: string,
  content: BoardContent = buildBoardContent(),
): Promise<string> {
  const { waiting } = await readBoard(await askProposal(browser, boardId, content));
  if (waiting === null) throw new Error('the proposed board does not wait');
  return waiting.versionId;
}

export async function askDecision(
  browser: Browser,
  versionId: string,
  isAccepted: boolean,
): Promise<Response> {
  return await browser.request('POST', `/api/board-versions/${versionId}/decision`, {
    isAccepted,
  });
}

export async function askDeletion(browser: Browser, boardId: string): Promise<Response> {
  return await browser.request('DELETE', `/api/boards/${boardId}`);
}
