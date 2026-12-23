import type { CompetitionPhase } from '@domain/competition.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { isPseudoAllowed, normalizePseudo } from '@domain/pseudo.core';
import { z } from 'zod';

export type EntranceMode = 'sign-up' | 'sign-in';

export interface EntranceValues {
  readonly mode: EntranceMode;
  readonly pseudo: string;
  readonly password: string;
  readonly goalPoints: string;
}

type EntranceField = 'pseudo' | 'password' | 'goalPoints';

export const EMPTY_ENTRANCE_VALUES: EntranceValues = {
  mode: 'sign-up',
  pseudo: '',
  password: '',
  goalPoints: '',
};

const WHOLE_NUMBER = /^\d+$/u;

function isGoalAllowed(typedGoal: string): boolean {
  const { minimum, maximum } = INPUT_BOUNDS.goalPoints;
  const goalPoints = Number(typedGoal);
  return WHOLE_NUMBER.test(typedGoal) && goalPoints >= minimum && goalPoints <= maximum;
}

const signUpFields = {
  mode: z.literal('sign-up'),
  pseudo: z.string().transform(normalizePseudo).refine(isPseudoAllowed),
  password: z
    .string()
    .min(INPUT_BOUNDS.passwordLength.minimum)
    .max(INPUT_BOUNDS.passwordLength.maximum),
  goalPoints: z.string().trim().refine(isGoalAllowed).transform(Number),
};

const signInFields = {
  mode: z.literal('sign-in'),
  pseudo: z.string().transform(normalizePseudo).pipe(z.string().min(1)),
  password: z.string().min(1),
};

// @FollowsBlueprint core-form-schema
const entranceSchema = z.discriminatedUnion('mode', [
  z.object(signUpFields),
  z.object(signInFields),
]);

type EntranceSubmission = z.infer<typeof entranceSchema>;

export function readEntranceSubmission(values: EntranceValues): EntranceSubmission | null {
  return entranceSchema.safeParse(values).data ?? null;
}

const ERROR_KEYS_BY_MODE = {
  'sign-up': {
    pseudo: 'entrance.error.pseudo',
    password: 'entrance.error.password',
    goalPoints: 'entrance.error.goal',
  },
  'sign-in': {
    pseudo: 'entrance.error.pseudo-missing',
    password: 'entrance.error.password-missing',
    goalPoints: 'entrance.error.goal',
  },
} as const satisfies Readonly<Record<EntranceMode, Readonly<Record<EntranceField, string>>>>;

export type EntranceErrorKey = (typeof ERROR_KEYS_BY_MODE)[EntranceMode][EntranceField];

const FIELDS_IN_READING_ORDER = ['pseudo', 'password', 'goalPoints'] as const;

export function selectInvalidFields(values: EntranceValues): readonly EntranceField[] {
  const read = entranceSchema.safeParse(values);
  const refusedNames = new Set(read.error?.issues.map((issue) => issue.path[0]));
  return FIELDS_IN_READING_ORDER.filter((field) => refusedNames.has(field));
}

export function selectEntranceErrorKeys(
  values: EntranceValues,
  submittedMode: EntranceMode | null,
): Partial<Record<EntranceField, EntranceErrorKey>> {
  if (submittedMode !== values.mode) return {};
  return Object.fromEntries(
    selectInvalidFields(values).map((field) => [field, ERROR_KEYS_BY_MODE[values.mode][field]]),
  );
}

export function selectGoalHintKey(
  phase: CompetitionPhase,
): 'entrance.goal-hint-open' | 'entrance.goal-hint-locked' {
  return phase === 'before' ? 'entrance.goal-hint-open' : 'entrance.goal-hint-locked';
}
