import { z } from 'zod';
import type { Action } from '@domain/action.types';
import { createApp } from '@api/app';
import { PLAYER_TOKEN_HEADER, PLAYER_TOKEN_SCHEME } from '@api/games/player-token.middleware';

const app = createApp();

const seatIndexSchema = z.number().int().nonnegative();

const tableSeatSchema = z.object({
  seat: seatIndexSchema,
  kind: z.enum(['human', 'bot']),
  nickname: z.string(),
  colour: z.string(),
  bot: z.object({ level: z.string(), style: z.string() }).nullable(),
  isReady: z.boolean(),
});

const actionSchema = z.custom<Action>(
  (value) => typeof value === 'object' && value !== null && 'type' in value,
);

const viewSchema = z.looseObject({
  viewer: z.looseObject({ kind: z.enum(['seat', 'spectator', 'replay']) }),
  revision: z.number(),
  phase: z.string(),
  seats: z.array(z.looseObject({ seat: seatIndexSchema, handCount: z.number() })),
  ownHand: z.looseObject({ hand: z.record(z.string(), z.number()) }).nullable(),
  setup: z.unknown(),
  deadlines: z.array(z.looseObject({ kind: z.string(), at: z.string() })),
  connectedSeats: z.array(seatIndexSchema),
  legalActions: z.array(actionSchema),
});

const recordSchema = z.looseObject({
  revision: z.number(),
  actor: z.looseObject({ kind: z.string() }),
  action: actionSchema,
  outcome: z.unknown(),
  revisionSeen: z.number(),
});

const absenceSchema = z
  .object({
    reason: z.string(),
    turns: z.number(),
    points: z.object({ before: z.number(), after: z.number() }),
  })
  .nullable();

const answerSchema = z.object({
  code: z.string(),
  status: z.enum(['lobby', 'live', 'finished']),
  hostSeat: seatIndexSchema,
  rematchCode: z.string().nullable(),
  table: z.array(tableSeatSchema),
  view: viewSchema,
  log: z.array(recordSchema),
  absence: absenceSchema,
  refused: z.string().optional(),
});

const seatedSchema = answerSchema.extend({ seatToken: z.string().nullable() });

const replaySchema = z.object({
  code: z.string(),
  replay: z.looseObject({ revision: z.number(), records: z.array(recordSchema) }),
});

const errorEnvelopeSchema = z.object({ error: z.string() });

export type GameSnapshot = z.infer<typeof answerSchema>;
export type SeatedSnapshot = z.infer<typeof seatedSchema>;
export type ReplaySnapshot = z.infer<typeof replaySchema>;
export type ViewSnapshot = z.infer<typeof viewSchema>;

export const CLASSIC_SETTINGS = {
  mode: 'classic',
  expansions: [],
  dice: 'random',
  mapLayout: 'standard',
  pointTarget: 10,
  friendlyBlocker: false,
  rushClockSeconds: 30,
  turnTimerSeconds: null,
  seatCount: 2,
} as const;

export async function request(
  method: string,
  path: string,
  options: { body?: unknown; token?: string | null } = {},
): Promise<Response> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (options.token !== undefined && options.token !== null) {
    headers[PLAYER_TOKEN_HEADER] = `${PLAYER_TOKEN_SCHEME} ${options.token}`;
  }
  return await app.request(path, {
    method,
    headers,
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
}

async function readBody(response: Response): Promise<unknown> {
  const responseBody: unknown = await response.json();
  return responseBody;
}

export async function readError(response: Response): Promise<string> {
  return errorEnvelopeSchema.parse(await readBody(response)).error;
}

export async function readAnswer(response: Response): Promise<GameSnapshot> {
  return answerSchema.parse(await readBody(response));
}

export async function readReplayAnswer(response: Response): Promise<ReplaySnapshot> {
  return replaySchema.parse(await readBody(response));
}

export function readSeatToken(seated: Pick<SeatedSnapshot, 'code' | 'seatToken'>): string {
  if (seated.seatToken === null) throw new Error(`no seat in ${seated.code}`);
  return seated.seatToken;
}

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export async function hostAGame(body: Record<string, unknown> = {}): Promise<SeatedSnapshot> {
  const response = await request('POST', '/api/games', {
    body: { nickname: 'Ada', settings: CLASSIC_SETTINGS, ...body },
  });
  return seatedSchema.parse(await readBody(response));
}

export async function joinTheGame(code: string, nickname: string): Promise<SeatedSnapshot> {
  const response = await request('POST', `/api/games/${code}/seats`, { body: { nickname } });
  return seatedSchema.parse(await readBody(response));
}

export async function startTheGame(code: string, hostToken: string): Promise<GameSnapshot> {
  return await readAnswer(await request('POST', `/api/games/${code}/start`, { token: hostToken }));
}

export async function play(
  code: string,
  token: string,
  action: Action,
  revisionSeen: number,
): Promise<Response> {
  return await request('POST', `/api/games/${code}/actions`, {
    token,
    body: { action, revisionSeen },
  });
}

export async function advance(
  code: string,
  revisionSeen: number,
  token: string | null = null,
): Promise<GameSnapshot> {
  return await readAnswer(
    await request('POST', `/api/games/${code}/advance`, { token, body: { revisionSeen } }),
  );
}

export async function readGameView(
  code: string,
  token: string | null = null,
): Promise<GameSnapshot> {
  return await readAnswer(await request('GET', `/api/games/${code}`, { token }));
}

export function firstLegalAction(view: ViewSnapshot): Action {
  const action = view.legalActions[0];
  if (action === undefined) throw new Error(`no legal action at revision ${view.revision}`);
  return action;
}

export function collectHands(value: unknown): unknown[] {
  const list = z.array(z.unknown()).safeParse(value);
  if (list.success) return list.data.flatMap(collectHands);
  const fields = z.record(z.string(), z.unknown()).safeParse(value);
  if (!fields.success) return [];
  return Object.entries(fields.data).flatMap(([key, child]): unknown[] =>
    key === 'hand' ? [child, ...collectHands(child)] : collectHands(child),
  );
}
