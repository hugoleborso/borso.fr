import { isPieceSetId, type PieceSetId } from '@/theme/piece-sets.utils';
import { z } from 'zod';
import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import {
  DEFAULT_OPPONENT_STRENGTH,
  isOpponentStrengthId,
  type OpponentStrengthId,
} from '@/opponent/opponent-strength.core';
import { type BoardThemeId, isBoardThemeId } from '@/theme/boardThemes.utils';
import {
  DEFAULT_LOOK_ID,
  isLookId,
  isStoredCoachCharacter,
  type LookId,
  type StoredCoachCharacter,
} from '@/theme/looks.utils';

export const NEW_CARDS_PER_DAY_DEFAULT = 10;
export const NEW_CARDS_PER_DAY_MAXIMUM = 30;
const DEFAULT_SIDE = 'white';
const DEFAULT_BOARD_STYLE: BoardThemeId = 'look';
const DEFAULT_COACH_CHARACTER: StoredCoachCharacter = 'look';
const IS_EVALUATION_BAR_SHOWN_BY_DEFAULT = true;
const IS_MOVE_SOUND_ON_BY_DEFAULT = false;

const NO_PLAYER_NAME = '';

const playerNameSchema = z.string().catch(NO_PLAYER_NAME);
const sideSchema = z.enum(['white', 'black']);
const newCardsPerDaySchema = z.int().min(0).max(NEW_CARDS_PER_DAY_MAXIMUM);

const persistedStateSchema = z.object({
  side: sideSchema.catch(DEFAULT_SIDE),
  boardStyle: z.custom<BoardThemeId>(isBoardThemeId).catch(DEFAULT_BOARD_STYLE),
  newCardsPerDay: newCardsPerDaySchema.catch(NEW_CARDS_PER_DAY_DEFAULT),
  opponentStrength: z
    .custom<OpponentStrengthId>(isOpponentStrengthId)
    .catch(DEFAULT_OPPONENT_STRENGTH),
  isEvaluationBarShown: z.boolean().catch(IS_EVALUATION_BAR_SHOWN_BY_DEFAULT),
  isMoveSoundOn: z.boolean().catch(IS_MOVE_SOUND_ON_BY_DEFAULT),
  playerNames: z
    .object({ chesscom: playerNameSchema, lichess: playerNameSchema })
    .catch({ chesscom: NO_PLAYER_NAME, lichess: NO_PLAYER_NAME }),
  lookId: z.custom<LookId>(isLookId).catch(DEFAULT_LOOK_ID),
  pieceSet: z.custom<PieceSetId>(isPieceSetId).catch('look'),
  coachCharacter: z
    .custom<StoredCoachCharacter>(isStoredCoachCharacter)
    .catch(DEFAULT_COACH_CHARACTER),
});

export type Side = z.infer<typeof sideSchema>;
export type PersistedState = z.infer<typeof persistedStateSchema>;

export const DEFAULT_PERSISTED_STATE: PersistedState = persistedStateSchema.parse({});

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function parsePersistedState(rawValue: string | null): PersistedState {
  return parseStoredRecord(rawValue, persistedStateSchema) ?? DEFAULT_PERSISTED_STATE;
}

export function isNewCardsPerDay(value: unknown): value is number {
  return newCardsPerDaySchema.safeParse(value).success;
}

export function listNewCardsPerDayChoices(): number[] {
  return Array.from({ length: NEW_CARDS_PER_DAY_MAXIMUM + 1 }, (_unused, count) => count);
}

export function toNewCardsPerDay(value: string, current: number): number {
  const count = value.trim() === '' ? Number.NaN : Number(value);
  return isNewCardsPerDay(count) ? count : current;
}

export function stringifyPersistedState(state: PersistedState): string {
  return JSON.stringify(state);
}
