export const GAME_ERROR_CODES = [
  'game-not-found',
  'not-a-player',
  'not-host',
  'not-in-lobby',
  'host-stays',
  'seat-not-open',
  'colour-taken',
  'not-finished',
  'value-out-of-range',
  'session-required',
  'sign-in-refused',
  'email-taken',
  'link-expired',
  'passkey-refused',
  'google-unavailable',
  'group-not-found',
  'not-a-member',
  'too-many-attempts',
] as const;

export type GameErrorCode = (typeof GAME_ERROR_CODES)[number];

export type GameErrorStatus = 400 | 401 | 403 | 404 | 409 | 429;

const STATUS_BY_CODE: Readonly<Record<GameErrorCode, GameErrorStatus>> = {
  'game-not-found': 404,
  'not-a-player': 401,
  'not-host': 403,
  'not-in-lobby': 409,
  'host-stays': 409,
  'seat-not-open': 409,
  'colour-taken': 409,
  'not-finished': 409,
  'value-out-of-range': 400,
  'session-required': 401,
  'sign-in-refused': 401,
  'email-taken': 409,
  'link-expired': 400,
  'passkey-refused': 400,
  'google-unavailable': 409,
  'group-not-found': 404,
  'not-a-member': 403,
  'too-many-attempts': 429,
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
