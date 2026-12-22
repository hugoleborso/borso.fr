import { z } from 'zod';

export const CHOICE_TEXT_LIMIT = 70;
export const NAME_TEXT_LIMIT = 40;
export const PLAN_LABEL_LIMIT = 48;
export const QUESTION_TEXT_LIMIT = 160;
export const FEEDBACK_TEXT_LIMIT = 160;
export const EXPLANATION_TEXT_LIMIT = 280;
const MINIMUM_RATING = 600;
const MAXIMUM_RATING = 2000;
const MINIMUM_CHOICES = 3;
const MAXIMUM_CHOICES = 4;
const MINIMUM_POSITIONS = 2;
const MAXIMUM_POSITIONS = 3;
const DISTRACTOR_COUNT = 3;
const LONG_DASH_PATTERN = /[\u2013\u2014]/;
const MOVE_PATTERN = /[a-h][1-8]|O-O|\.\.\.|\b[KQRBNDTFC][a-h]?\b/;
const SOURCE_PATTERN = /^https:\/\/\S+$/;

function buildTextSchema(limit: number) {
  const text = z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .refine((value) => !LONG_DASH_PATTERN.test(value), 'holds a long dash');
  return z.strictObject({ en: text, fr: text });
}

const planLabel = buildTextSchema(PLAN_LABEL_LIMIT).refine(
  ({ en, fr }) => !MOVE_PATTERN.test(en) && !MOVE_PATTERN.test(fr),
  'names a move, a square or a piece letter',
);

const choiceText = buildTextSchema(CHOICE_TEXT_LIMIT);
const nameText = buildTextSchema(NAME_TEXT_LIMIT);
const questionText = buildTextSchema(QUESTION_TEXT_LIMIT);
const feedbackText = buildTextSchema(FEEDBACK_TEXT_LIMIT);
const explanationText = buildTextSchema(EXPLANATION_TEXT_LIMIT);
const identifier = z.string().min(1);
const rating = z.int().min(MINIMUM_RATING).max(MAXIMUM_RATING);
const orientation = z.enum(['white', 'black']);
const choice = z.strictObject({ id: identifier, text: choiceText });
const board = { fen: identifier, orientation };

const planCatalogueSchema = z.array(z.strictObject({ id: identifier, label: planLabel }));

// @FollowsBlueprint schema-input-only
const strategySchema = z.array(
  z.strictObject({
    id: identifier,
    fen: identifier,
    rating,
    question: questionText,
    plans: z
      .array(z.strictObject({ id: identifier, moveUci: identifier }))
      .min(MINIMUM_CHOICES)
      .max(MAXIMUM_CHOICES),
    planAnswerId: identifier,
    reasons: z.array(choice).min(MINIMUM_CHOICES).max(MAXIMUM_CHOICES),
    reasonAnswerId: identifier,
    planFeedback: feedbackText,
    explanation: explanationText,
    source: z.string().regex(SOURCE_PATTERN).optional(),
  }),
);

const patternsSchema = z.array(
  z.strictObject({
    id: identifier,
    rating,
    name: nameText,
    idea: explanationText,
    plansForReader: explanationText,
    positions: z
      .array(
        z.strictObject({
          id: identifier,
          ...board,
          alsoShows: z.array(identifier).optional(),
        }),
      )
      .min(MINIMUM_POSITIONS)
      .max(MAXIMUM_POSITIONS),
  }),
);

const wordsSchema = z.array(
  z.strictObject({
    id: identifier,
    rating,
    term: nameText,
    definition: explanationText,
    example: z.strictObject({ ...board, highlight: z.array(identifier).optional() }).nullable(),
    distractorIds: z.array(identifier).length(DISTRACTOR_COUNT),
  }),
);

const endgameLesson = z.strictObject({
  id: identifier,
  ...board,
  rating,
  question: questionText,
  rule: explanationText,
});

const endgamesSchema = z.array(
  z.discriminatedUnion('kind', [
    endgameLesson.extend({
      kind: z.literal('choice'),
      choices: z.array(choice).min(MINIMUM_CHOICES).max(MAXIMUM_CHOICES),
      answerId: identifier,
    }),
    endgameLesson.extend({
      kind: z.literal('move'),
      solutionUci: z.array(identifier).min(1),
      acceptedFirstMovesUci: z.array(identifier).optional(),
    }),
  ]),
);

export const writtenContentSchema = z
  .strictObject({
    plans: planCatalogueSchema.optional(),
    strategy: strategySchema.optional(),
    patterns: patternsSchema.optional(),
    words: wordsSchema.optional(),
    endgames: endgamesSchema.optional(),
  })
  .superRefine(({ plans = [], strategy = [] }, context) => {
    const catalogueIds = new Set(plans.map((plan) => plan.id));
    for (const [entryIndex, entry] of strategy.entries()) {
      for (const [planIndex, { id }] of entry.plans.entries()) {
        if (catalogueIds.has(id)) continue;
        context.addIssue({
          code: 'custom',
          path: ['strategy', entryIndex, 'plans', planIndex, 'id'],
          message: `"${id}" is not in the catalogue of plans`,
        });
      }
    }
  });

export type WrittenContent = z.infer<typeof writtenContentSchema>;
