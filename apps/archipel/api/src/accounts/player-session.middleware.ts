import type { Context, MiddlewareHandler } from 'hono';
import { GameError } from '../helpers/errors/game-error.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { readSessionPlayer } from './accounts.service';

const PLAYER_ID_KEY = 'playerId';
const SET_COOKIE_HEADER = 'set-cookie';

// @FollowsBlueprint middleware-session-gate
export const readOptionalSession: MiddlewareHandler = async (context, next) => {
  const playerId = await readSessionPlayer(context.req.raw.headers);
  context.set(PLAYER_ID_KEY, playerId);
  if (playerId !== null) addWideEventFields({ 'player.id': playerId });
  await next();
};

export function readPlayerId(context: Context): string | null {
  const playerId: unknown = context.get(PLAYER_ID_KEY);
  return typeof playerId === 'string' ? playerId : null;
}

export function requirePlayerId(context: Context): string {
  const playerId = readPlayerId(context);
  if (playerId === null) throw new GameError('session-required');
  return playerId;
}

export function writeCookies(context: Context, cookies: readonly string[]): void {
  for (const cookie of cookies) context.header(SET_COOKIE_HEADER, cookie, { append: true });
}
