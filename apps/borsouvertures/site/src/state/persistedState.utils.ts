import { z } from 'zod';
import { type CalendarDay, isCalendarDay } from '@domain/calendar-day.core';
import type { CardId } from '@domain/review-event.core';
import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import {
  type CoachCharacterId,
  DEFAULT_COACH_CHARACTER_ID,
  isCoachCharacterId,
} from '@/coach/coach-character.core';
import {
  DEFAULT_OPPONENT_STRENGTH,
  isOpponentStrengthId,
  type OpponentStrengthId,
} from '@/opponent/opponent-strength.core';
import { DEFAULT_DAILY_GOAL, isDailyGoalChoice } from '@/ratings/daily-goal.core';
import { type BoardThemeId, isBoardThemeId } from '@/theme/boardThemes.utils';
import { isPieceSetId, type PieceSetId } from '@/theme/piece-sets.utils';

export const NEW_CARDS_PER_DAY_DEFAULT = 10;
export const NEW_CARDS_PER_DAY_MAXIMUM = 30;
const DEFAULT_SIDE = 'white';
const DEFAULT_BOARD_STYLE: BoardThemeId = 'veillee';
const DEFAULT_PIECE_SET: PieceSetId = 'veillee';
const IS_EVALUATION_BAR_SHOWN_BY_DEFAULT = true;
const IS_MOVE_SOUND_ON_BY_DEFAULT = false;

const NO_PLAYER_NAME = '';

const playerNameSchema = z.string().catch(NO_PLAYER_NAME);
const sideSchema = z.enum(['white', 'black']);
const newCardsPerDaySchema = z.int().min(0).max(NEW_CARDS_PER_DAY_MAXIMUM);

const retiredLookIdSchema = z.enum(['arcade', 'stickers', 'grenadine']);

const COACH_CHARACTER_BY_RETIRED_LOOK = {
  arcade: 'fighter',
  stickers: 'crown',
  grenadine: 'grenadine',
} as const satisfies Record<z.infer<typeof retiredLookIdSchema>, CoachCharacterId>;

const coachOfRetiredLookSchema = z.looseObject({
  lookId: retiredLookIdSchema,
  coachCharacter: z.literal('look').optional(),
});

function nameCoachOfRetiredLook(stored: unknown): unknown {
  const followed = coachOfRetiredLookSchema.safeParse(stored);
  if (!followed.success) return stored;
  const coachCharacter = COACH_CHARACTER_BY_RETIRED_LOOK[followed.data.lookId];
  return { ...followed.data, coachCharacter };
}

const foundOnReturnSchema = z.object({ day: z.string(), cardIds: z.array(z.string()) });

const pickedGoalSchema = z.object({
  fromDay: z.string().refine(isCalendarDay),
  points: z.custom<number>(isDailyGoalChoice).catch(DEFAULT_DAILY_GOAL),
});

const pickedGoalsSchema = z
  .array(pickedGoalSchema.nullable().catch(null))
  .catch([])
  .transform((goals) => goals.filter((goal) => goal !== null));

const settingsSchema = z.object({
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
  pieceSet: z.custom<PieceSetId>(isPieceSetId).catch(DEFAULT_PIECE_SET),
  coachCharacter: z.custom<CoachCharacterId>(isCoachCharacterId).catch(DEFAULT_COACH_CHARACTER_ID),
  foundOnReturn: foundOnReturnSchema.nullable().catch(null),
  pickedGoals: pickedGoalsSchema,
});

const persistedStateSchema = z.preprocess(nameCoachOfRetiredLook, settingsSchema);

export interface ReturnFind {
  day: CalendarDay;
  cardId: CardId;
}

export type Side = z.infer<typeof sideSchema>;
export type FoundOnReturn = z.infer<typeof foundOnReturnSchema>;
export type PersistedState = z.infer<typeof persistedStateSchema>;

export const DEFAULT_PERSISTED_STATE: PersistedState = persistedStateSchema.parse({});

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function parsePersistedState(rawValue: string | null): PersistedState {
  return parseStoredRecord(rawValue, persistedStateSchema) ?? DEFAULT_PERSISTED_STATE;
}

export function addReturnFind(
  foundOnReturn: FoundOnReturn | null,
  { day, cardId }: ReturnFind,
): FoundOnReturn {
  const foundThatDay = foundOnReturn?.day === day ? foundOnReturn.cardIds : [];
  return { day, cardIds: [...new Set([...foundThatDay, cardId])] };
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
