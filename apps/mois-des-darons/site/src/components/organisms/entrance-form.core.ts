import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { isPseudoAllowed, normalizePseudo } from '@domain/pseudo.core';
import { z } from 'zod';

export type EntranceMode = 'sign-up' | 'sign-in';

export interface EntranceValues {
  readonly mode: EntranceMode;
  readonly pseudo: string;
  readonly password: string;
}

type EntranceField = 'pseudo' | 'password';

export const EMPTY_ENTRANCE_VALUES: EntranceValues = {
  mode: 'sign-up',
  pseudo: '',
  password: '',
};

const signUpFields = {
  mode: z.literal('sign-up'),
  pseudo: z.string().transform(normalizePseudo).refine(isPseudoAllowed),
  password: z
    .string()
    .min(INPUT_BOUNDS.passwordLength.minimum)
    .max(INPUT_BOUNDS.passwordLength.maximum),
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

type EntranceAttempt = Pick<EntranceSubmission, 'pseudo' | 'password'>;

export function isAttemptOf(attempt: EntranceAttempt | undefined, values: EntranceValues): boolean {
  const submission = readEntranceSubmission(values);
  if (submission === null) return false;
  return attempt?.pseudo === submission.pseudo && attempt.password === submission.password;
}

const ERROR_KEYS_BY_MODE = {
  'sign-up': {
    pseudo: 'entrance.error.pseudo',
    password: 'entrance.error.password',
  },
  'sign-in': {
    pseudo: 'entrance.error.pseudo-missing',
    password: 'entrance.error.password-missing',
  },
} as const satisfies Readonly<Record<EntranceMode, Readonly<Record<EntranceField, string>>>>;

export type EntranceErrorKey = (typeof ERROR_KEYS_BY_MODE)[EntranceMode][EntranceField];

const FIELDS_IN_READING_ORDER = ['pseudo', 'password'] as const;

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

interface EntranceSend {
  readonly variables: EntranceAttempt | undefined;
  readonly error: unknown;
  readonly isPending: boolean;
}

export interface EntranceFormFacts {
  readonly values: EntranceValues;
  readonly submittedMode: EntranceMode | null;
  readonly signUp: EntranceSend;
  readonly signIn: EntranceSend;
}

export interface EntranceFormView {
  readonly isSignUp: boolean;
  readonly errorKeys: ReturnType<typeof selectEntranceErrorKeys>;
  readonly isPending: boolean;
  readonly failure: unknown;
}

// @FollowsBlueprint core-view-projection
export function describeEntranceForm(facts: EntranceFormFacts): EntranceFormView {
  const { values, submittedMode, signUp, signIn } = facts;
  const isSignUp = values.mode === 'sign-up';
  const attempt = isSignUp ? signUp : signIn;
  return {
    isSignUp,
    errorKeys: selectEntranceErrorKeys(values, submittedMode),
    isPending: signUp.isPending || signIn.isPending,
    failure: isAttemptOf(attempt.variables, values) ? attempt.error : null,
  };
}
