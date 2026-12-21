import { z } from 'zod';
import { type Browser, hostAs, joinAs } from './account-utils';
import { lowerPointTarget } from './database-utils';
import { firstLegalAction, play, readGameView, startTheGame } from './game-utils';

const SETUP_ACTIONS_FOR_TWO_SEATS = 8;
const POINT_TARGET_REACHED_BY_SETUP = 2;

export interface FinishedTable {
  readonly code: string;
  readonly tokens: readonly [string, string];
}

function requireToken(token: string | null): string {
  if (token === null) throw new Error('the seat was not claimed');
  return token;
}

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export async function seatTwo(host: Browser, guest: Browser): Promise<FinishedTable> {
  const hosted = await hostAs(host, 'Ada');
  const joined = await joinAs(guest, hosted.code, 'Bob');
  return {
    code: hosted.code,
    tokens: [requireToken(hosted.seatToken), requireToken(joined.seatToken)],
  };
}

export async function finishTwoSeatGame(host: Browser, guest: Browser): Promise<FinishedTable> {
  return await finishSeatedGame(await seatTwo(host, guest));
}

export async function finishSeatedGame(table: FinishedTable): Promise<FinishedTable> {
  await lowerPointTarget(table.code, POINT_TARGET_REACHED_BY_SETUP);
  await startTheGame(table.code, table.tokens[0]);
  for (let step = 0; step < SETUP_ACTIONS_FOR_TWO_SEATS; step += 1) {
    const views = await Promise.all(
      table.tokens.map(async (token) => ({ token, answer: await readGameView(table.code, token) })),
    );
    const acting = views.find((candidate) => candidate.answer.view.legalActions.length > 0);
    if (acting === undefined) throw new Error('no seat may act');
    const view = acting.answer.view;
    await play(table.code, acting.token, firstLegalAction(view), view.revision);
  }
  return table;
}

const historySeatSchema = z.object({
  seat: z.number(),
  kind: z.enum(['human', 'bot']),
  nickname: z.string(),
  colour: z.string(),
  points: z.number().nullable(),
});

const historyPageSchema = z.object({
  games: z.array(
    z.looseObject({
      code: z.string(),
      status: z.string(),
      ownSeat: z.number(),
      winner: z.number().nullable(),
      groupId: z.string().nullable(),
      seats: z.array(historySeatSchema),
    }),
  ),
  next: z.string().nullable(),
});

export type HistoryPageSnapshot = z.infer<typeof historyPageSchema>;

export async function readHistoryPage(
  browser: Browser,
  cursor?: string,
): Promise<HistoryPageSnapshot> {
  const query = cursor === undefined ? '' : `?cursor=${cursor}`;
  const response = await browser.request('GET', `/api/me/history${query}`);
  const body: unknown = await response.json();
  return historyPageSchema.parse(body);
}

const memberSchema = z.object({
  playerId: z.string(),
  nickname: z.string(),
  colour: z.string().nullable(),
  isYou: z.boolean(),
});

const groupSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  members: z.array(memberSchema),
  gamesPlayed: z.number(),
  lastPlayedAt: z.string().nullable(),
  liveGame: z.object({ code: z.string(), status: z.string(), startedAt: z.string() }).nullable(),
});

export type GroupSnapshot = z.infer<typeof groupSchema>;

export async function readGroupAnswer(response: Response): Promise<GroupSnapshot> {
  const body: unknown = await response.json();
  return z.object({ group: groupSchema }).parse(body).group;
}

export async function readGroupList(browser: Browser): Promise<readonly GroupSnapshot[]> {
  const body: unknown = await (await browser.request('GET', '/api/groups')).json();
  return z.object({ groups: z.array(groupSchema) }).parse(body).groups;
}

const leaderboardSchema = z.object({
  rows: z.array(
    z.looseObject({
      rank: z.number(),
      nickname: z.string(),
      gamesPlayed: z.number(),
      wins: z.number(),
      totalPoints: z.number(),
      isYou: z.boolean(),
    }),
  ),
  games: z.array(
    z.looseObject({ code: z.string(), winner: z.looseObject({ nickname: z.string() }).nullable() }),
  ),
});

export async function readLeaderboardAnswer(response: Response) {
  const body: unknown = await response.json();
  return leaderboardSchema.parse(body);
}
