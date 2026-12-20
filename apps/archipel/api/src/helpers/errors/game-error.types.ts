export const GAME_ERROR_CODES = [
  'game-not-found',
  'not-a-player',
  'not-host',
  'not-in-lobby',
  'seat-not-open',
  'colour-taken',
  'not-finished',
  'value-out-of-range',
] as const;

export type GameErrorCode = (typeof GAME_ERROR_CODES)[number];

export type GameErrorStatus = 400 | 401 | 403 | 404 | 409;

const STATUS_BY_CODE: Readonly<Record<GameErrorCode, GameErrorStatus>> = {
  'game-not-found': 404,
  'not-a-player': 401,
  'not-host': 403,
  'not-in-lobby': 409,
  'seat-not-open': 409,
  'colour-taken': 409,
  'not-finished': 409,
  'value-out-of-range': 400,
};

// @FollowsBlueprint named-domain-error
export class GameError extends Error {
  public readonly code: GameErrorCode;
  public readonly status: GameErrorStatus;

  constructor(code: GameErrorCode) {
    super(code);
    this.name = 'GameError';
    this.code = code;
    this.status = STATUS_BY_CODE[code];
  }
}

export function isGameError(candidate: unknown): candidate is GameError {
  return candidate instanceof GameError;
}
