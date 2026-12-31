import { z } from 'zod';

const bound = z.union([z.number(), z.bigint()]);
const refusalSchema = z.union([
  z.string().transform((text) => ({ code: 'told', text }) as const),
  z.object({ code: z.literal('too_small'), origin: z.string(), minimum: bound }),
  z.object({ code: z.literal('too_big'), origin: z.string(), maximum: bound }),
  z.object({ code: z.literal('invalid_format'), message: z.string().regex(/^(?!Invalid )/u) }),
]);

interface RefusalTexts {
  readonly empty: string;
  readonly toCorrect: string;
  readonly tooShort: (minimum: string) => string;
  readonly tooLong: (maximum: string) => string;
  readonly tooLow: (minimum: string) => string;
  readonly tooHigh: (maximum: string) => string;
}

const TEXTS: Readonly<Record<'en' | 'fr', RefusalTexts>> = {
  en: {
    empty: 'Fill this in',
    toCorrect: 'Correct this',
    tooShort: (minimum) => `At least ${minimum} characters`,
    tooLong: (maximum) => `At most ${maximum} characters`,
    tooLow: (minimum) => `At least ${minimum}`,
    tooHigh: (maximum) => `At most ${maximum}`,
  },
  fr: {
    empty: 'À remplir',
    toCorrect: 'À corriger',
    tooShort: (minimum) => `${minimum} caractères au moins`,
    tooLong: (maximum) => `${maximum} caractères au plus`,
    tooLow: (minimum) => `${minimum} au moins`,
    tooHigh: (maximum) => `${maximum} au plus`,
  },
};

const FEWEST_TO_BE_FILLED = 1;
const TYPED_TEXT = 'string';

// @FollowsBlueprint core-decision
export function describeRefusal(refusal: unknown, language: string): string {
  const texts = language.startsWith('fr') ? TEXTS.fr : TEXTS.en;
  const locale = language === '' ? undefined : language;
  const { data: reason } = refusalSchema.safeParse(refusal);
  if (reason === undefined) return texts.toCorrect;
  if (reason.code === 'told') return reason.text;
  if (reason.code === 'invalid_format') return `${texts.toCorrect} · ${reason.message}`;
  if (reason.code === 'too_big') {
    const maximum = reason.maximum.toLocaleString(locale);
    return reason.origin === TYPED_TEXT ? texts.tooLong(maximum) : texts.tooHigh(maximum);
  }
  if (reason.origin !== 'number' && Number(reason.minimum) === FEWEST_TO_BE_FILLED) {
    return texts.empty;
  }
  const minimum = reason.minimum.toLocaleString(locale);
  return reason.origin === TYPED_TEXT ? texts.tooShort(minimum) : texts.tooLow(minimum);
}

export function describeBlank(language: string): string {
  return (language.startsWith('fr') ? TEXTS.fr : TEXTS.en).empty;
}

interface JudgedForm {
  readonly fieldMeta: Readonly<Record<string, { readonly errors: readonly unknown[] } | undefined>>;
  readonly errors: readonly unknown[];
}

export interface FieldRefusal {
  readonly fieldName: string;
  readonly text: string;
}

const WHOLE_FORM = 'the form';

// @FollowsBlueprint core-view-projection
export function listRefusals(
  { fieldMeta, errors }: JudgedForm,
  language: string,
): readonly [FieldRefusal, ...FieldRefusal[]] {
  const [first, ...others] = Object.entries(fieldMeta).flatMap(([fieldName, meta]) =>
    (meta?.errors ?? [])
      .slice(0, 1)
      .map((refusal) => ({ fieldName, text: describeRefusal(refusal, language) })),
  );
  if (first !== undefined) return [first, ...others];
  return [{ fieldName: WHOLE_FORM, text: describeRefusal(errors[0], language) }];
}
